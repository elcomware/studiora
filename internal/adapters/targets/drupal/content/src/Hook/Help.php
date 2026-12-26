<?php

declare(strict_types=1);

namespace Drupal\STUDIORA_MODULE\Hook;

use Drupal\Core\Hook\Attribute\Hook;
use Drupal\Core\StringTranslation\StringTranslationTrait;
use Drupal\Core\Url;

/**
 * The page behind the module's Help link: where the website's parts are.
 */
final class Help {

  use StringTranslationTrait;

  #[Hook('help')]
  public function help(string $route_name): ?array {
    if ($route_name !== 'help.page.STUDIORA_MODULE') {
      return NULL;
    }
    $places = [
      [$this->t('Pages'), 'system.admin_content', $this->t('Each page of the design, with one text item per section.')],
      [$this->t('Header, footer and other shared parts'), 'entity.block_content.collection', $this->t('Change one once and every page follows.')],
      [$this->t('Menus'), 'entity.menu.collection', $this->t('The links in the header and footer.')],
      [$this->t('Update the website'), 'STUDIORA_MODULE.update', $this->t('Bring in a newer export.')],
    ];
    $rows = [];
    foreach ($places as [$title, $route, $about]) {
      $url = Url::fromRoute($route);
      $rows[] = [['data' => $url->access() ? ['#type' => 'link', '#title' => $title, '#url' => $url] : ['#markup' => $title]], $about];
    }
    return [
      'about' => ['#markup' => '<p>' . $this->t('This module brought in the website and put it in Drupal as ordinary content. It can be uninstalled, and everything stays.') . '</p>'],
      'places' => ['#type' => 'table', '#header' => [$this->t('What'), $this->t('About')], '#rows' => $rows],
    ];
  }

}
