<?php

declare(strict_types=1);

namespace Drupal\STUDIORA_MODULE;

use Drupal\block\Entity\Block;
use Drupal\block_content\Entity\BlockContent;
use Drupal\block_content\Entity\BlockContentType;
use Drupal\contact\Entity\ContactForm;
use Drupal\Core\Entity\ContentEntityInterface;
use Drupal\Core\File\FileExists;
use Drupal\Core\File\FileSystemInterface;
use Drupal\editor\Entity\Editor;
use Drupal\field\Entity\FieldConfig;
use Drupal\field\Entity\FieldStorageConfig;
use Drupal\file\Entity\File;
use Drupal\filter\Entity\FilterFormat;
use Drupal\language\Entity\ConfigurableLanguage;
use Drupal\menu_link_content\Entity\MenuLinkContent;
use Drupal\node\Entity\Node;
use Drupal\node\Entity\NodeType;
use Drupal\node\NodeInterface;
use Drupal\system\Entity\Menu;
use Drupal\user\Entity\Role;
use Psr\Container\ContainerInterface;

/**
 * Turns the design's pages, menus and files into ordinary Drupal content.
 *
 * Everything it makes belongs to Drupal afterwards: this module can be
 * uninstalled and the website stays.
 */
final class Importer {

  private const THEME = 'STUDIORA_THEME';
  private const ROOT = '@studiora@/';
  private const FILES = 'public://STUDIORA_THEME';

  /**
   * The website, as exported.
   */
  private array $site;

  /**
   * What earlier imports made: key => ['id' => …, 'mark' => fingerprint].
   */
  private array $made;

  /**
   * Page address in the design => address in Drupal.
   */
  private array $addresses = [];

  /**
   * Design page ID => node ID.
   */
  private array $nodes = [];

  private array $kept = [];

  private function __construct(private ContainerInterface $container) {
    $this->site = json_decode(file_get_contents($this->folder() . '/content/site.json'), TRUE, 512, JSON_THROW_ON_ERROR);
    $this->made = $this->container->get('state')->get('studiora.' . self::THEME, []);
  }

  public static function create(ContainerInterface $container): self {
    return new self($container);
  }

  /**
   * Brings the website in, or a newer export of it.
   *
   * @param bool $replace
   *   Also replace what was changed in Drupal since the last import.
   *
   * @return array
   *   How many pages and menus were written, and the names of those kept.
   */
  public function import(bool $replace = FALSE): array {
    $first = !$this->made;
    $empty = !$this->container->get('entity_type.manager')->getStorage('node')->getQuery()->accessCheck(FALSE)->range(0, 1)->execute();

    $this->contactModule();
    $this->theme();
    $this->languages($first && $empty);
    $this->formats();
    $this->fields();
    $this->files();
    $this->pages($replace);
    $pages = $this->sections($replace);
    $menus = $this->menus($replace);
    $this->removals($replace);
    $this->parts($replace);
    $this->contact();

    $config = $this->container->get('config.factory')->getEditable('system.site');
    if ($first || $replace) {
      $config->set('name', $this->site['name'])->set('slogan', $this->site['slogan']);
    }
    if (($first || $replace) && ($home = $this->homeNode())) {
      $config->set('page.front', '/node/' . $home);
    }
    $config->save();
    $this->container->get('state')->set('studiora.' . self::THEME, $this->made);
    drupal_flush_all_caches();
    return ['pages' => $pages, 'menus' => $menus, 'kept' => $this->kept];
  }

  private function folder(): string {
    return DRUPAL_ROOT . '/' . $this->container->get('extension.list.module')->getPath('STUDIORA_MODULE');
  }

  private function theme(): void {
    if (!$this->container->get('theme_handler')->themeExists(self::THEME)) {
      $this->container->get('theme_installer')->install([self::THEME]);
    }
    if (!$this->made) {
      $this->container->get('config.factory')->getEditable('system.theme')->set('default', self::THEME)->save();
    }
  }

  /**
   * Adds the design's languages. An empty site also starts in the design's.
   */
  private function languages(bool $default): void {
    if (!$this->site['multilingual']) {
      return;
    }
    foreach ($this->site['languages'] as $language) {
      $known = ConfigurableLanguage::load($language['id']);
      if ($known && $default && $language['direction'] !== '') {
        $known->set('direction', $language['direction'])->save();
      }
      if (!$known) {
        $new = ConfigurableLanguage::createFromLangcode($language['id']);
        if ($language['label'] !== '' && $new->label() === NULL) {
          $new->setName($language['label']);
        }
        if ($language['direction'] !== '') {
          $new->set('direction', $language['direction']);
        }
        $new->save();
      }
    }
    if ($default) {
      $config = $this->container->get('config.factory');
      $id = $this->site['languages'][0]['id'];
      $config->getEditable('system.site')->set('default_langcode', $id)->save();
      // The default language has no word in the address, the others do.
      $negotiation = $config->getEditable('language.negotiation');
      $prefixes = $negotiation->get('url.prefixes') ?? [];
      foreach ($prefixes as $code => $prefix) {
        $prefixes[$code] = $code === $id ? '' : ($prefix ?: $code);
      }
      $negotiation->set('url.prefixes', $prefixes)->save();
      $this->container->get('language_manager')->reset();
    }
  }

  /**
   * Two text formats: one with Drupal's editor, one for markup it would change.
   */
  private function formats(): void {
    foreach (['studiora' => 'Website section', 'studiora_code' => 'Website section, as code'] as $id => $name) {
      if (FilterFormat::load($id)) {
        continue;
      }
      FilterFormat::create(['format' => $id, 'name' => $name, 'weight' => 10, 'filters' => []])->save();
      if ($id === 'studiora') {
        Editor::create([
          'format' => $id,
          'editor' => 'ckeditor5',
          'settings' => [
            'toolbar' => [
              'items' => ['heading', 'bold', 'italic', 'link', '|', 'bulletedList', 'numberedList', 'blockQuote', '|', 'drupalInsertImage', 'insertTable', '|', 'undo', 'redo', '|', 'sourceEditing'],
            ],
            'plugins' => [
              'ckeditor5_heading' => ['enabled_headings' => ['heading2', 'heading3', 'heading4', 'heading5', 'heading6']],
              'ckeditor5_imageResize' => ['allow_resize' => TRUE],
              'ckeditor5_list' => ['properties' => ['reversed' => TRUE, 'startIndex' => TRUE], 'multiBlock' => TRUE],
              'ckeditor5_sourceEditing' => ['allowed_tags' => []],
            ],
          ],
          'image_upload' => [
            'status' => TRUE,
            'scheme' => 'public',
            'directory' => 'inline-images',
            'max_size' => NULL,
            'max_dimensions' => ['width' => NULL, 'height' => NULL],
          ],
        ])->save();
      }
    }
    // The people who already may write any HTML may write sections too.
    foreach (Role::loadMultiple() as $role) {
      if (!$role->isAdmin() && $role->hasPermission('use text format full_html')) {
        $role->grantPermission('use text format studiora')->grantPermission('use text format studiora_code')->save();
      }
    }
  }

  /**
   * Adds the fields a page of the design needs to Drupal's Basic page.
   */
  private function fields(): void {
    if (!NodeType::load('page')) {
      NodeType::create([
        'type' => 'page',
        'name' => 'Basic page',
        'description' => 'Pages of the website, such as About us.',
        'display_submitted' => FALSE,
        'new_revision' => TRUE,
      ])->save();
    }
    if (!BlockContentType::load('studiora_part')) {
      BlockContentType::create([
        'id' => 'studiora_part',
        'label' => 'Header and footer',
        'description' => 'The parts that every page of the website shares.',
        'revision' => TRUE,
      ])->save();
    }
    $formats = ['allowed_formats' => ['studiora', 'studiora_code']];
    $template = [];
    foreach ($this->site['templates'] as $id => $name) {
      $template[$id] = $name;
    }
    $show = ['type' => 'text_default', 'label' => 'hidden'];
    $fields = [
      ['node', 'page', 'studiora_sections', 'text_long', 'Sections', 'Each section of the page. Drag them into another order.', -1, [], $formats, ['type' => 'text_textarea', 'settings' => ['rows' => 9]], $show],
      ['node', 'page', 'studiora_template', 'list_string', 'Layout', '', 1, ['allowed_values' => $template], [], ['type' => 'options_select'], NULL],
      ['node', 'page', 'studiora_belongs_to', 'entity_reference', 'Belongs to', 'The page whose menu item is marked while a visitor reads this one.', 1, ['target_type' => 'node'], ['handler' => 'default:node', 'handler_settings' => ['target_bundles' => ['page' => 'page']]], ['type' => 'entity_reference_autocomplete'], NULL],
      ['node', 'page', 'studiora_search_title', 'string', 'Title for search engines', 'Leave empty to use the page title.', 1, ['max_length' => 255], [], ['type' => 'string_textfield'], NULL],
      ['node', 'page', 'studiora_description', 'string_long', 'Description for search engines', '', 1, [], [], ['type' => 'string_textarea', 'settings' => ['rows' => 2]], NULL],
      ['node', 'page', 'studiora_share_image', 'string', 'Picture for shared links', 'The address of a picture.', 1, ['max_length' => 255], [], ['type' => 'string_textfield'], NULL],
      ['node', 'page', 'studiora_noindex', 'boolean', 'Keep out of search engines', '', 1, [], [], ['type' => 'boolean_checkbox'], NULL],
      ['block_content', 'studiora_part', 'studiora_sections', 'text_long', 'Content', 'Words such as [studiora-menu…] show a menu. Edit its links under Structure, Menus.', 1, [], $formats, ['type' => 'text_textarea', 'settings' => ['rows' => 12]], $show],
    ];
    $added = [];
    foreach ($fields as $i => [$entity, $bundle, $name, $type, $label, $help, $cardinality, $storage, $settings, $widget, $formatter]) {
      $found = FieldStorageConfig::loadByName($entity, $name);
      if (!$found) {
        FieldStorageConfig::create([
          'entity_type' => $entity,
          'field_name' => $name,
          'type' => $type,
          'cardinality' => $cardinality,
          'settings' => $storage,
        ])->save();
      }
      elseif ($name === 'studiora_template') {
        $found->setSetting('allowed_values', $template + $found->getSetting('allowed_values'))->save();
      }
      if (FieldConfig::loadByName($entity, $bundle, $name)) {
        continue;
      }
      FieldConfig::create([
        'entity_type' => $entity,
        'bundle' => $bundle,
        'field_name' => $name,
        'label' => $label,
        'description' => $help,
        'settings' => $settings,
        'translatable' => TRUE,
      ])->save();
      $added[$entity . '.' . $bundle][$name] = [$widget + ['weight' => 5 + $i], $formatter];
    }
    // Forms, pages and their storage know the fields only after all exist.
    $this->container->get('entity_type.manager')->clearCachedDefinitions();
    $this->container->get('entity_field.manager')->clearCachedFieldDefinitions();
    $displays = $this->container->get('entity_display.repository');
    foreach ($added as $place => $components) {
      [$entity, $bundle] = explode('.', $place);
      $form = $displays->getFormDisplay($entity, $bundle);
      $view = $displays->getViewDisplay($entity, $bundle);
      foreach ($components as $name => [$widget, $formatter]) {
        $form->setComponent($name, $widget);
        $formatter ? $view->setComponent($name, $formatter + ['weight' => 0]) : $view->removeComponent($name);
      }
      $form->save();
      $view->removeComponent('links')->save();
    }
    if ($this->site['multilingual']) {
      $this->container->get('content_translation.manager')->setEnabled('node', 'page', TRUE);
      $this->container->get('router.builder')->setRebuildNeeded();
    }
  }

  /**
   * Copies pictures and downloads into Drupal's files.
   */
  private function files(): void {
    $system = $this->container->get('file_system');
    foreach ($this->site['files'] as $name) {
      $uri = self::FILES . '/' . $name;
      $source = $this->folder() . '/content/' . $name;
      $folder = dirname($uri);
      $system->prepareDirectory($folder, FileSystemInterface::CREATE_DIRECTORY | FileSystemInterface::MODIFY_PERMISSIONS);
      if (is_file($uri) && filesize($uri) === filesize($source) && md5_file($uri) === md5_file($source)) {
        continue;
      }
      $system->copy($source, $uri, FileExists::Replace);
      $known = $this->container->get('entity_type.manager')->getStorage('file')->loadByProperties(['uri' => $uri]);
      $file = $known ? reset($known) : File::create(['uri' => $uri, 'uid' => 1]);
      $file->setPermanent();
      $file->setSize(filesize($uri));
      $file->save();
    }
  }

  /**
   * Makes every page, so that links between them have somewhere to go.
   */
  private function pages(bool $replace): void {
    foreach ($this->site['pages'] as $page) {
      $key = 'page:' . $page['id'];
      $node = isset($this->made[$key]) ? Node::load($this->made[$key]['id']) : NULL;
      if (!$node && isset($this->made[$key]) && !$replace) {
        // Deleted in Drupal.
        continue;
      }
      $language = $page['language'];
      if (!$node && $page['translationOf'] !== '' && isset($this->nodes[$page['translationOf']])) {
        $node = Node::load($this->nodes[$page['translationOf']]);
      }
      if (!$node) {
        $node = Node::create(['type' => 'page', 'langcode' => $language, 'uid' => 1, 'title' => $page['title'], 'status' => 1]);
        $node->save();
      }
      if (!$node->hasTranslation($language)) {
        $node->addTranslation($language, ['title' => $page['title'], 'status' => 1, 'uid' => 1])->save();
      }
      $this->nodes[$page['id']] = $node->id();
      $this->made[$key] ??= ['id' => $node->id(), 'mark' => ''];
      $this->made[$key]['id'] = $node->id();
      $this->made[$key]['language'] = $language;
      $this->addresses[$page['path']] = $this->address($node, $page);
    }
  }

  /**
   * The address Drupal gives a page.
   *
   * Written out, because a language added in this request does not take part in
   * Drupal's own addresses before the next one.
   */
  private function address(NodeInterface $node, array $page): string {
    $prefix = '';
    if ($this->site['multilingual']) {
      $prefix = $this->container->get('config.factory')->get('language.negotiation')->get('url.prefixes')[$page['language']] ?? '';
    }
    return base_path() . implode('/', array_filter([$prefix, $page['alias']], 'strlen'));
  }

  private function homeNode(): ?string {
    foreach ($this->site['pages'] as $page) {
      if ($page['home']) {
        return $this->nodes[$page['id']] ?? NULL;
      }
    }
    return NULL;
  }

  /**
   * Replaces the design's addresses with this site's.
   */
  private function links(string $html): string {
    $files = $this->container->get('file_url_generator');
    return preg_replace_callback('~' . preg_quote(self::ROOT, '~') . '([^"\'\s?#,)&]*)~', function ($m) use ($files) {
      if (preg_match('~^(assets|downloads)/~', $m[1])) {
        return $files->generateString(self::FILES . '/' . rawurldecode($m[1]));
      }
      return $this->addresses[$m[1]] ?? base_path() . $m[1];
    }, $html);
  }

  private function body(array $sections): array {
    return array_map(fn ($section) => [
      'value' => $this->links($section['html']),
      'format' => $section['code'] ? 'studiora_code' : 'studiora',
    ], $sections);
  }

  /**
   * Writes the pages' content.
   */
  private function sections(bool $replace): int {
    $count = 0;
    foreach ($this->site['pages'] as $page) {
      $key = 'page:' . $page['id'];
      if (!isset($this->nodes[$page['id']])) {
        continue;
      }
      $node = Node::load($this->nodes[$page['id']])->getTranslation($page['language']);
      if ($this->changed($key, $node) && !$replace) {
        $this->kept[] = $page['title'];
        continue;
      }
      $before = $this->fingerprint($node);
      $node->setTitle($page['title']);
      $node->set('studiora_sections', $this->body($page['sections']));
      $node->set('studiora_template', $page['template']);
      $node->set('studiora_belongs_to', $this->nodes[$page['belongsTo']] ?? NULL);
      $node->set('studiora_search_title', $page['searchTitle']);
      $node->set('studiora_description', $page['description']);
      $node->set('studiora_share_image', $this->links($page['shareImage']));
      $node->set('studiora_noindex', $page['noIndex']);
      if ($page['alias'] !== '') {
        $node->set('path', ['alias' => '/' . $page['alias'], 'langcode' => $page['language'], 'pathauto' => 0] + ($node->get('path')->first()?->getValue() ?? []));
      }
      $mark = $this->fingerprint($node);
      if ($mark !== $before || $this->made[$key]['mark'] === '') {
        $node->setNewRevision($this->made[$key]['mark'] !== '');
        $node->save();
        $count++;
      }
      $this->made[$key]['mark'] = $this->fingerprint($node);
    }
    return $count;
  }

  /**
   * Deletes pages the design no longer has.
   *
   * After the menus, because Drupal drops a deleted page's links from them.
   */
  private function removals(bool $replace): void {
    $wanted = array_flip(array_map(static fn ($page) => 'page:' . $page['id'], $this->site['pages']));
    foreach ($this->made as $key => $entry) {
      if (!str_starts_with($key, 'page:') || isset($wanted[$key])) {
        continue;
      }
      // No longer part of the design. Keep it when someone worked on it.
      $node = Node::load($entry['id']);
      $language = $entry['language'] ?? '';
      $node = $node?->hasTranslation($language) ? $node->getTranslation($language) : $node;
      if ($node && ($replace || !$this->changed($key, $node))) {
        if ($node->isDefaultTranslation()) {
          $node->delete();
        }
        else {
          $untranslated = $node->getUntranslated();
          $untranslated->removeTranslation($language);
          $untranslated->save();
        }
      }
      elseif ($node) {
        $this->kept[] = $node->label();
      }
      unset($this->made[$key]);
    }
  }

  private function changed(string $key, ContentEntityInterface $entity): bool {
    $mark = $this->made[$key]['mark'] ?? '';
    return $mark !== '' && $mark !== $this->fingerprint($entity);
  }

  private function fingerprint(ContentEntityInterface $entity): string {
    $values = [$entity->label()];
    foreach (['studiora_sections', 'studiora_template', 'studiora_belongs_to', 'studiora_search_title', 'studiora_description', 'studiora_share_image', 'studiora_noindex'] as $field) {
      if ($entity->hasField($field)) {
        foreach ($entity->get($field) as $item) {
          // An empty field and one that was never set are the same.
          if ($value = (string) ($item->value ?? $item->target_id)) {
            $values[] = $field . ':' . $value . ':' . ($field === 'studiora_sections' ? $item->format : '');
          }
        }
      }
    }
    return hash('sha256', implode("\n", $values));
  }

  /**
   * Writes the menus as ordinary Drupal menus.
   */
  private function menus(bool $replace): int {
    $count = 0;
    foreach ($this->site['menus'] as $menu) {
      $key = 'menu:' . $menu['id'];
      if (!Menu::load($menu['id'])) {
        Menu::create(['id' => $menu['id'], 'label' => $menu['name'], 'description' => 'Links of the website designed in Studiora.'])->save();
      }
      if (isset($this->made[$key]) && $this->made[$key]['mark'] !== $this->menuMark($menu['id']) && !$replace) {
        $this->kept[] = $menu['name'];
        continue;
      }
      $storage = $this->container->get('entity_type.manager')->getStorage('menu_link_content');
      $source = hash('sha256', serialize([$menu['items'], $this->nodes]));
      if (isset($this->made[$key]) && ($this->made[$key]['source'] ?? '') === $source && !$replace) {
        continue;
      }
      // Links without children first: Drupal keeps the children of a deleted
      // link by moving them up.
      while ($links = $storage->loadByProperties(['menu_name' => $menu['id']])) {
        $parents = array_map(static fn ($link) => $link->getParentId(), $links);
        $storage->delete(array_filter($links, static fn ($link) => !in_array($link->getPluginId(), $parents, TRUE)) ?: $links);
      }
      $this->menuLinks($menu['id'], $menu['items'], '');
      $this->made[$key] = ['id' => $menu['id'], 'mark' => $this->menuMark($menu['id']), 'source' => $source];
      $count++;
    }
    return $count;
  }

  private function menuLinks(string $menu, array $items, string $parent): void {
    foreach ($items as $weight => $item) {
      $extra = $item['extra'];
      if (isset($extra['panel']['captionHref'])) {
        $extra['panel']['captionHref'] = $this->links($extra['panel']['captionHref']);
      }
      $link = MenuLinkContent::create([
        'title' => $item['label'],
        'link' => [
          'uri' => $this->uri($item),
          'options' => $extra ? ['attributes' => ['data-studiora' => json_encode($extra, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE)]] : [],
        ],
        'description' => $item['description'],
        'menu_name' => $menu,
        'parent' => $parent,
        'weight' => $weight,
        'expanded' => TRUE,
        'langcode' => $this->site['languages'][0]['id'],
      ]);
      $link->save();
      $this->menuLinks($menu, $item['items'], $link->getPluginId());
    }
  }

  private function uri(array $item): string {
    $section = $item['anchor'] === '' ? '' : '#' . $item['anchor'];
    if ($item['page'] !== '') {
      if (!isset($this->nodes[$item['page']])) {
        return 'route:<nolink>';
      }
      return ($item['home'] ? 'internal:/' : 'entity:node/' . $this->nodes[$item['page']]) . $section;
    }
    $url = $item['url'];
    if ($url === '' || $url === '#') {
      return 'route:<nolink>';
    }
    if (preg_match('~^[a-z][a-z0-9+.-]*:~i', $url)) {
      return $url;
    }
    return 'internal:' . (in_array($url[0], ['/', '?', '#'], TRUE) ? '' : '/') . $url;
  }

  private function menuMark(string $menu): string {
    $values = [];
    foreach ($this->container->get('entity_type.manager')->getStorage('menu_link_content')->loadByProperties(['menu_name' => $menu]) as $link) {
      $values[] = implode('|', [$link->id(), $link->getTitle(), $link->getDescription(), $link->get('link')->uri, serialize($link->get('link')->options), $link->getParentId(), $link->getWeight(), (int) $link->isEnabled()]);
    }
    sort($values);
    return hash('sha256', implode("\n", $values));
  }

  /**
   * Writes the header, footer and other shared parts as blocks.
   */
  private function parts(bool $replace): void {
    foreach ($this->site['parts'] as $part) {
      $key = 'part:' . $part['region'];
      $block = isset($this->made[$key]) ? BlockContent::load($this->made[$key]['id']) : NULL;
      if (!$block && isset($this->made[$key]) && !$replace) {
        continue;
      }
      $block ??= BlockContent::create(['type' => 'studiora_part', 'info' => $part['name'], 'langcode' => $this->site['languages'][0]['id']]);
      if (!$block->isNew() && $this->changed($key, $block) && !$replace) {
        $this->kept[] = $part['name'];
        continue;
      }
      $block->set('info', $part['name']);
      $block->set('studiora_sections', $this->body($part['sections']));
      $block->save();
      $this->made[$key] = ['id' => $block->id(), 'mark' => $this->fingerprint(BlockContent::load($block->id()))];
      $place = self::THEME . '_' . $part['region'];
      if (!Block::load($place)) {
        Block::create([
          'id' => $place,
          'theme' => self::THEME,
          'region' => $part['region'],
          'plugin' => 'block_content:' . $block->uuid(),
          'settings' => ['id' => 'block_content:' . $block->uuid(), 'label' => $part['name'], 'label_display' => '0', 'provider' => 'block_content'],
        ])->save();
      }
    }
  }

  /**
   * Switches on the Contact module for a contact form.
   *
   * Drupal 12 no longer brings it, so the website also works without.
   */
  private function contactModule(): void {
    if (!$this->site['contact'] || $this->container->get('module_handler')->moduleExists('contact')) {
      return;
    }
    if (!$this->container->get('extension.list.module')->exists('contact')) {
      $this->container->get('messenger')->addWarning(t('The contact form cannot send messages yet. Add the Contact module from drupal.org, then use “Update the website” under Configuration.'));
      return;
    }
    $this->container->get('module_installer')->install(['contact']);
    $this->container = \Drupal::getContainer();
  }

  /**
   * A contact form that writes to the site's own email address.
   */
  private function contact(): void {
    $address = $this->container->get('config.factory')->get('system.site')->get('mail');
    if (!$this->site['contact'] || !$address || !$this->container->get('module_handler')->moduleExists('contact') || ContactForm::load('STUDIORA_CONTACT')) {
      return;
    }
    ContactForm::create([
      'id' => 'STUDIORA_CONTACT',
      'label' => 'Website contact form',
      'recipients' => [$address],
      'message' => '',
      'redirect' => '',
      'reply' => '',
      'weight' => 0,
    ])->save();
    foreach (['anonymous', 'authenticated'] as $id) {
      Role::load($id)?->grantPermission('access site-wide contact form')->save();
    }
  }

}
