<?php

declare(strict_types=1);

namespace Drupal\STUDIORA_THEME;

use Drupal\contact\Entity\ContactForm;
use Drupal\Component\Render\MarkupInterface;
use Drupal\Component\Serialization\Json;
use Drupal\Component\Utility\Html;
use Drupal\Core\Cache\Cache;
use Drupal\Core\Language\LanguageInterface;
use Drupal\Core\Menu\MenuTreeParameters;
use Drupal\Core\Render\Markup;
use Drupal\Core\Url;
use Drupal\node\NodeInterface;

/**
 * Puts Drupal's menus, names and links in the design's markup.
 *
 * The markup marks each place with a word such as [studiora-menu|studiora-main].
 * Values are URL encoded.
 */
final class Fill implements \ArrayAccess {

  private const ROOT = '@studiora@/';

  private ?NodeInterface $node;

  /**
   * The menu trees read for this page.
   */
  private array $menus = [];

  public function __construct() {
    $this->node = self::currentNode();
  }

  public function offsetExists(mixed $offset): bool {
    return TRUE;
  }

  public function offsetGet(mixed $offset): MarkupInterface {
    return Markup::create($this->text((string) $offset));
  }

  public function offsetSet(mixed $offset, mixed $value): void {}

  public function offsetUnset(mixed $offset): void {}

  /**
   * The node this page shows, if it shows one.
   */
  public static function currentNode(): ?NodeInterface {
    $match = \Drupal::routeMatch();
    foreach (['node', 'node_preview'] as $name) {
      $node = $match->getParameter($name);
      if ($node instanceof NodeInterface && in_array($match->getRouteName(), ['entity.node.canonical', 'entity.node.latest_version', 'entity.node.preview'], TRUE)) {
        return \Drupal::service('entity.repository')->getTranslationFromContext($node);
      }
    }
    return NULL;
  }

  /**
   * A text field's value, or an empty string.
   */
  public static function field(?NodeInterface $node, string $name): string {
    return $node && $node->hasField($name) ? trim((string) $node->get($name)->value) : '';
  }

  /**
   * The regions that hold the design's shared parts.
   */
  public static function regions(): array {
    $info = \Drupal::service('extension.list.theme')->getExtensionInfo('STUDIORA_THEME');
    return array_values(array_filter(array_keys($info['regions'] ?? []), static fn ($id) => str_starts_with($id, 'part_')));
  }

  /**
   * Whether a block shows the design's markup: a shared part or the page.
   */
  public static function fills(array $elements): bool {
    $block = $elements['content']['#block_content'] ?? NULL;
    return ($elements['#plugin_id'] ?? '') === 'system_main_block' || ($block && $block->bundle() === 'studiora_part');
  }

  /**
   * Lets Drupal cache filled markup for as long as it is right.
   */
  public function cacheWith(array &$variables): void {
    $variables['#cache']['contexts'] = Cache::mergeContexts($variables['#cache']['contexts'] ?? [], ['url.path', 'url.site', 'languages', 'user.permissions']);
    $variables['#cache']['tags'] = Cache::mergeTags($variables['#cache']['tags'] ?? [], $this->cacheTags());
  }

  /**
   * Gives the front page one address, not also /node/1.
   */
  public static function frontAddress(array &$content): void {
    if (!isset($content['#attached']['html_head_link']) || !\Drupal::service('path.matcher')->isFrontPage()) {
      return;
    }
    foreach ($content['#attached']['html_head_link'] as &$link) {
      if (($link[0]['rel'] ?? '') === 'canonical') {
        $link[0]['href'] = Url::fromRoute('<front>', [], ['absolute' => TRUE])->toString();
      }
    }
  }

  /**
   * What the filled places depend on.
   */
  private function cacheTags(): array {
    $tags = ['config:system.site', 'config:system.menu.main'];
    foreach (self::data()['menus'] as $menu) {
      $tags[] = 'config:system.menu.' . $menu;
    }
    return $this->node ? Cache::mergeTags($tags, $this->node->getCacheTags()) : $tags;
  }

  /**
   * Facts about the design that the markup does not hold.
   */
  private static function data(): array {
    static $data;
    return $data ??= json_decode(file_get_contents(dirname(__DIR__) . '/studiora.json'), TRUE);
  }

  /**
   * Adds the browser tab's icon and what search engines and shared links show.
   */
  public static function attachHead(array &$page): void {
    $data = self::data();
    $icon = $data['icon'] ?? '';
    if ($icon !== '' && theme_get_setting('favicon.use_default', 'STUDIORA_THEME') !== 0 && theme_get_setting('favicon.use_default', 'STUDIORA_THEME') !== FALSE) {
      $links = array_filter($page['#attached']['html_head_link'] ?? [], static fn ($link) => !str_contains($link[0]['rel'] ?? '', 'icon'));
      $links[] = [['rel' => 'icon', 'href' => self::themeUrl() . 'assets/' . $icon]];
      $page['#attached']['html_head_link'] = array_values($links);
    }
    $node = self::currentNode();
    if (!$node) {
      return;
    }
    $front = \Drupal::service('path.matcher')->isFrontPage();
    if (!$node->hasField('studiora_description')) {
      return;
    }
    $title = self::field($node, 'studiora_search_title') ?: (string) ($front ? \Drupal::config('system.site')->get('name') : $node->label());
    $description = self::field($node, 'studiora_description') ?: trim((string) \Drupal::config('system.site')->get('slogan'));
    $tags = ['og:type' => 'website', 'og:title' => $title, 'og:description' => $description];
    $image = self::field($node, 'studiora_share_image');
    if ($image !== '') {
      $tags['og:image'] = str_starts_with($image, '/') ? \Drupal::request()->getSchemeAndHttpHost() . $image : $image;
    }
    $add = static function (string $key, string $value, string $content) use (&$page): void {
      if ($content !== '') {
        $page['#attached']['html_head'][] = [['#tag' => 'meta', '#attributes' => [$key => $value, 'content' => $content]], 'studiora_' . $value];
      }
    };
    $add('name', 'description', $description);
    foreach ($tags as $name => $content) {
      $add('property', $name, $content);
    }
    $add('name', 'twitter:card', $image !== '' ? 'summary_large_image' : 'summary');
    if ($node->get('studiora_noindex')->value) {
      $add('name', 'robots', 'noindex, follow');
    }
  }

  private static function themeUrl(): string {
    return base_path() . \Drupal::service('extension.list.theme')->getPath('STUDIORA_THEME') . '/';
  }

  /**
   * Fills every place in a piece of markup.
   */
  private function text(string $html): string {
    if (str_contains($html, self::ROOT)) {
      $theme = self::themeUrl();
      $html = str_replace([self::ROOT . 'assets/', self::ROOT . 'downloads/', self::ROOT], [$theme . 'assets/', $theme . 'downloads/', base_path()], $html);
    }
    if (!str_contains($html, '[studiora-')) {
      return $html;
    }
    $word = '(?:<p>\s*)?\[studiora-%s((?:\|[^\]\[<>]*)?)\](?:\s*</p>)?';
    // A page without translations needs no language list, nor its frame.
    $html = preg_replace_callback('~(<nav\b[^>]*>)\s*' . sprintf($word, 'languages') . '\s*</nav>~', function ($m) {
      $links = $this->languages();
      return $links === '' ? '' : $m[1] . $links . '</nav>';
    }, $html);
    return preg_replace_callback('~' . sprintf($word, '([a-z]+)') . '~', function ($m) {
      $values = array_map('rawurldecode', explode('|', substr($m[2], 1)));
      return match ($m[1]) {
        'site' => Html::escape((string) \Drupal::config('system.site')->get('name')),
        'slogan' => Html::escape((string) \Drupal::config('system.site')->get('slogan')),
        'title' => $this->title(),
        'menu' => $this->menu($values),
        'breadcrumbs' => $this->breadcrumbs($values[0] ?? '', $values[1] ?? ''),
        'contact' => $this->contact($values),
        // Not one of ours: someone wrote it.
        default => $m[0],
      };
    }, $html);
  }

  /**
   * What search engines read about the questions in a page's FAQ sections.
   */
  public function questions(string $html): string {
    if (!str_contains($html, 'section-category-faq') || ($this->node?->hasField('studiora_noindex') && $this->node->get('studiora_noindex')->value)) {
      return '';
    }
    $path = new \DOMXPath(Html::load($html));
    $pairs = [];
    foreach ($path->query('//*[contains(concat(" ", @class, " "), " section-category-faq ")]//details[summary]') as $details) {
      // An answer that is not only words would be told incompletely.
      if ($path->query('.//img|.//video|.//iframe|.//form|.//table', $details)->length) {
        continue;
      }
      $question = trim($path->query('summary', $details)->item(0)->textContent);
      $answer = [];
      foreach ($path->query('node()[not(self::summary)]', $details) as $part) {
        $answer[] = trim($part->textContent);
      }
      $answer = implode("\n", array_filter($answer, 'strlen'));
      if ($question !== '' && $answer !== '') {
        $pairs[] = ['@type' => 'Question', 'name' => $question, 'acceptedAnswer' => ['@type' => 'Answer', 'text' => $answer]];
      }
    }
    return $pairs ? '<script type="application/ld+json">' . Json::encode(['@context' => 'https://schema.org', '@type' => 'FAQPage', 'mainEntity' => $pairs]) . '</script>' : '';
  }

  private function title(): string {
    if ($this->node) {
      return Html::escape((string) $this->node->label());
    }
    $request = \Drupal::request();
    $route = \Drupal::routeMatch()->getRouteObject();
    $title = $route ? \Drupal::service('title_resolver')->getTitle($request, $route) : '';
    if (is_array($title)) {
      return (string) \Drupal::service('renderer')->render($title);
    }
    return $title instanceof MarkupInterface ? (string) $title : Html::escape((string) $title);
  }

  private function breadcrumbs(string $home, string $separator): string {
    if (\Drupal::service('path.matcher')->isFrontPage()) {
      return '<li><span aria-current="page">' . Html::escape($home) . '</span></li>';
    }
    return '<li><a href="' . Html::escape(Url::fromRoute('<front>')->toString()) . '">' . Html::escape($home) . '</a></li>'
      . '<li><span class="breadcrumb-separator" aria-hidden="true">' . Html::escape($separator) . '</span><span aria-current="page">' . $this->title() . '</span></li>';
  }

  /**
   * Links to the published translations of this page.
   */
  private function languages(): string {
    if (!$this->node || !$this->node->isTranslatable()) {
      return '';
    }
    $manager = \Drupal::languageManager();
    $names = $manager->getNativeLanguages();
    $labels = array_column(self::data()['languages'], 'label', 'id');
    $languages = $manager->getLanguages();
    // The design's own order first, then languages added in Drupal.
    $languages = array_intersect_key($labels, $languages) + $languages;
    $here = $this->node->language()->getId();
    $front = \Drupal::service('path.matcher')->isFrontPage();
    $out = '';
    $count = 0;
    foreach (array_keys($languages) as $id) {
      $language = $manager->getLanguage((string) $id);
      if (!$this->node->hasTranslation($id) || !$this->node->getTranslation($id)->isPublished()) {
        continue;
      }
      $count++;
      $url = $front ? Url::fromRoute('<front>', [], ['language' => $language]) : $this->node->getTranslation($id)->toUrl();
      $current = $id === $here ? ' aria-current="page"' : '';
      $out .= '<li><a href="' . Html::escape($url->toString()) . '" lang="' . Html::escape($id) . '"' . $current . ' dir="auto">'
        . Html::escape($labels[$id] ?? (string) ($names[$id] ?? $language)->getName()) . '</a></li>';
    }
    return $count > 1 ? '<ul>' . $out . '</ul>' : '';
  }

  /**
   * Drupal's own contact form, with the words chosen in the design.
   */
  private function contact(array $labels): string {
    $id = 'STUDIORA_CONTACT';
    $form = \Drupal::moduleHandler()->moduleExists('contact') ? ContactForm::load($id) : NULL;
    if (!$form || !$form->access('view')) {
      return '<p>This form cannot send messages yet.</p>';
    }
    $message = \Drupal::entityTypeManager()->getStorage('contact_message')->create(['contact_form' => $id]);
    $build = \Drupal::service('entity.form_builder')->getForm($message);
    foreach (['name', 'mail'] as $i => $key) {
      if (($labels[$i] ?? '') !== '' && isset($build[$key])) {
        $build[$key]['#title'] = $labels[$i];
      }
    }
    if (($labels[2] ?? '') !== '' && isset($build['message']['widget'][0]['value'])) {
      $build['message']['widget'][0]['value']['#title'] = $labels[2];
    }
    if (($labels[3] ?? '') !== '' && isset($build['actions']['submit'])) {
      $build['actions']['submit']['#value'] = $labels[3];
    }
    $build['actions']['preview']['#access'] = FALSE;
    // A person who is signed in sees their own name in the form.
    $build['#cache']['contexts'][] = 'user';
    return (string) \Drupal::service('renderer')->render($build);
  }

  /**
   * The links of a Drupal menu, in the design's markup.
   */
  private function menu(array $values): string {
    $name = array_shift($values);
    $gap = '';
    $flags = [];
    foreach ($values as $value) {
      str_starts_with($value, 'gap=') ? $gap = substr($value, 4) : $flags[$value] = TRUE;
    }
    $items = $this->items($name);
    if (!$items && $name === (self::data()['menus'][0] ?? '')) {
      // The theme on its own still shows the site's main menu.
      $items = $this->items('main');
    }
    if (!$items) {
      return '';
    }
    $out = $gap === '' ? '<ul>' : '<ul style="gap:' . Html::escape($gap) . '">';
    foreach ($items as $i => $item) {
      $out .= $this->item($item, isset($flags['click']), isset($flags['mega']), isset($flags['marks']) ? [$items, $i] : NULL);
    }
    return $out . '</ul>';
  }

  /**
   * Reads a menu into plain items that the visitor may see.
   */
  private function items(string $name): array {
    if (isset($this->menus[$name])) {
      return $this->menus[$name];
    }
    $service = \Drupal::menuTree();
    $tree = $service->transform($service->load($name, (new MenuTreeParameters())->onlyEnabledLinks()), [
      ['callable' => 'menu.default_tree_manipulators:checkAccess'],
      ['callable' => 'menu.default_tree_manipulators:generateIndexAndSort'],
    ]);
    return $this->menus[$name] = $this->read($tree);
  }

  private function read(array $tree): array {
    $items = [];
    foreach ($tree as $element) {
      if (!$element->access?->isAllowed()) {
        continue;
      }
      $url = $element->link->getUrlObject();
      $extra = $url->getOption('attributes')['data-studiora'] ?? '';
      $items[] = [
        'label' => (string) $element->link->getTitle(),
        'description' => (string) $element->link->getDescription(),
        'href' => $url->isRouted() && $url->getRouteName() === '<nolink>' ? '#' : $url->setOption('attributes', [])->toString(),
        'page' => $this->page($url),
        'extra' => is_string($extra) && $extra !== '' ? (json_decode($extra, TRUE) ?: []) : [],
        'items' => $this->read($element->subtree),
      ];
    }
    return $items;
  }

  /**
   * The node a link opens, unless it opens one of the page's sections.
   */
  private function page(Url $url): string {
    if (!$url->isRouted() || $url->getOption('fragment')) {
      return '';
    }
    if ($url->getRouteName() === '<front>') {
      return preg_match('~^/node/(\d+)$~', (string) \Drupal::config('system.site')->get('page.front'), $m) ? $m[1] : '';
    }
    return $url->getRouteName() === 'entity.node.canonical' ? (string) $url->getRouteParameters()['node'] : '';
  }

  /**
   * The aria-current attribute of a link to a page.
   *
   * A menu that marks the active item marks one section only: the one the page
   * belongs to, then the page's own item, then the first that lists it.
   */
  private function current(string $page, ?array $marks): string {
    if ($page === '' || !$this->node) {
      return '';
    }
    $here = (string) $this->node->id();
    $owner = $this->node->hasField('studiora_belongs_to') ? (string) $this->node->get('studiora_belongs_to')->target_id : '';
    if ($page !== $here && $page !== $owner) {
      return '';
    }
    if ($marks) {
      [$items, $section] = $marks;
      $chosen = NULL;
      $best = 0;
      foreach ($items as $i => $top) {
        $lists = self::lists($top, $page);
        $rank = match (TRUE) {
          $page === $here && $owner !== '' && $top['page'] === $owner => 3,
          $top['page'] === $page => 2,
          $lists => 1,
          default => 0,
        };
        if ($rank > $best) {
          [$best, $chosen] = [$rank, $i];
        }
      }
      if ($chosen !== $section) {
        return '';
      }
    }
    return $page === $here ? ' aria-current="page"' : ' aria-current="true"';
  }

  private static function lists(array $item, string $page): bool {
    if ($item['page'] === $page) {
      return TRUE;
    }
    foreach ($item['items'] as $child) {
      if (self::lists($child, $page)) {
        return TRUE;
      }
    }
    return FALSE;
  }

  private function label(array $item): string {
    $icon = $item['extra']['icon'] ?? '';
    $body = '';
    if (is_string($icon) && preg_match('~^assets/([a-z0-9][a-z0-9._-]*)$~i', $icon, $m)) {
      $body = '<img src="' . self::themeUrl() . 'assets/' . $m[1] . '" alt="">';
    }
    elseif (is_string($icon) && $icon !== '') {
      $body = self::data()['icons'][$icon] ?? '';
    }
    return ($body === '' ? '' : '<span class="menu-item-icon" aria-hidden="true">' . $body . '</span>') . Html::escape($item['label']);
  }

  private static function description(string $text): string {
    return $text === '' ? '' : '<span class="menu-item-description">' . Html::escape($text) . '</span>';
  }

  private static function classes(string ...$names): string {
    $names = array_filter($names);
    return $names ? ' class="' . implode(' ', $names) . '"' : '';
  }

  private function item(array $item, bool $click, bool $mega, ?array $marks): string {
    $described = $item['description'] === '' ? '' : 'studiora-menu-described';
    $link = '<a href="' . Html::escape($item['href']) . '"' . $this->current($item['page'], $marks) . '>' . $this->label($item) . self::description($item['description']) . '</a>';
    if ($click && $item['items']) {
      $out = '<li class="has-submenu"><details><summary>' . Html::escape($item['label']) . '</summary><ul>';
      if (!self::inSubmenu($item)) {
        $out .= '<li' . self::classes($described) . '>' . $link . '</li>';
      }
      foreach ($item['items'] as $child) {
        $out .= $this->item($child, TRUE, FALSE, $marks);
      }
      return $out . '</ul></details></li>';
    }
    if (!$mega || !$item['items']) {
      return '<li' . self::classes($described) . '>' . $link . $this->list($item['items'], $click, $marks) . '</li>';
    }
    $sections = self::hasSections($item);
    $language = \Drupal::languageManager()->getCurrentLanguage(LanguageInterface::TYPE_CONTENT)->getId();
    $name = str_starts_with($language, 'fr') ? 'Sous-menu : ' . $item['label'] : $item['label'] . ' submenu';
    return '<li' . self::classes('has-studiora-mega', $sections ? 'studiora-mega-sections' : '', $described) . '>' . $link
      . '<details class="studiora-mega-disclosure"><summary aria-label="' . Html::escape($name) . '"><span aria-hidden="true"></span></summary>'
      . $this->panel($item, $sections, $marks) . '</details></li>';
  }

  /**
   * Whether the item's own submenu already leads to its page.
   */
  private static function inSubmenu(array $item): bool {
    $page = static fn (array $link): string => explode('#', $link['href'], 2)[0];
    return in_array($page($item), array_map($page, $item['items']), TRUE);
  }

  /**
   * Whether a panel has columns: an introduction, groups or a caption.
   */
  private static function hasSections(array $item): bool {
    $panel = $item['extra']['panel'] ?? [];
    if (array_filter([$panel['title'] ?? '', $panel['intro'] ?? '', $panel['link'] ?? ''], 'strlen')
      || ($panel['caption'] ?? '') !== '' && ($item['extra']['image'] ?? '') !== '') {
      return TRUE;
    }
    foreach ($item['items'] as $child) {
      if (($child['extra']['group'] ?? '') !== '') {
        return TRUE;
      }
    }
    return FALSE;
  }

  private function list(array $items, bool $click, ?array $marks): string {
    $out = '';
    foreach ($items as $item) {
      $out .= $this->item($item, $click, FALSE, $marks);
    }
    return $out === '' ? '' : '<ul>' . $out . '</ul>';
  }

  /**
   * A mega menu's panel: introduction, groups of links and a picture.
   */
  private function panel(array $item, bool $sections, ?array $marks): string {
    $extra = $item['extra'];
    $art = '';
    if (preg_match('~^assets/([a-z0-9][a-z0-9._-]*)$~i', (string) ($extra['image'] ?? ''), $m)) {
      $art = '<img src="' . self::themeUrl() . 'assets/' . $m[1] . '" alt="" decoding="async" loading="lazy">';
    }
    $out = '<ul class="studiora-mega-panel">';
    if (!$sections) {
      if ($art !== '') {
        $out .= '<li class="studiora-mega-art" aria-hidden="true">' . $art . '</li>';
      }
      foreach ($item['items'] as $child) {
        $out .= $this->item($child, FALSE, FALSE, $marks);
      }
      return $out . '</ul>';
    }
    $panel = ($extra['panel'] ?? []) + ['title' => '', 'intro' => '', 'link' => '', 'caption' => '', 'captionHref' => ''];
    $href = Html::escape($item['href']);
    if ($panel['title'] . $panel['intro'] . $panel['link'] !== '') {
      $out .= '<li' . self::classes('studiora-mega-intro', $panel['intro'] === '' ? '' : 'studiora-menu-described') . '><a href="' . $href . '"><span class="studiora-mega-title">'
        . Html::escape($panel['title'] ?: $item['label']) . '</span>' . self::description($panel['intro']) . '</a>';
      $out .= $panel['link'] === '' ? '</li>' : '<ul><li><a href="' . $href . '">' . Html::escape($panel['link']) . '</a></li></ul></li>';
    }
    $groups = [];
    foreach ($item['items'] as $child) {
      $title = (string) ($child['extra']['group'] ?? '');
      if ($title !== '' || !$groups) {
        $groups[] = ['title' => $title, 'items' => []];
      }
      $groups[array_key_last($groups)]['items'][] = $child;
    }
    foreach ($groups as $group) {
      $out .= '<li' . self::classes('studiora-mega-group', $group['title'] === '' ? 'is-untitled' : '') . '><span class="studiora-mega-title">'
        . Html::escape($group['title'] ?: $item['label']) . '</span>' . $this->list($group['items'], FALSE, $marks) . '</li>';
    }
    if ($art !== '') {
      $caption = $panel['captionHref'] === '' ? $href : Html::escape($panel['captionHref']);
      $out .= $panel['caption'] === '' ? '<li class="studiora-mega-art" aria-hidden="true">' . $art . '</li>'
        : '<li class="studiora-mega-art studiora-mega-feature"><a href="' . $caption . '">' . $art . '<span class="studiora-mega-caption">' . Html::escape($panel['caption']) . '</span></a></li>';
    }
    return $out . '</ul>';
  }

}
