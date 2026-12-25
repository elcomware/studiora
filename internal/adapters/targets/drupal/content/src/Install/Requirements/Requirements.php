<?php

declare(strict_types=1);

namespace Drupal\STUDIORA_MODULE\Install\Requirements;

use Drupal\Core\Extension\InstallRequirementsInterface;
use Drupal\Core\Extension\Requirement\RequirementSeverity;

/**
 * The content needs the website's theme beside it.
 */
final class STUDIORA_REQUIREMENTS implements InstallRequirementsInterface {

  public static function getRequirements(): array {
    \Drupal::service('extension.list.theme')->reset();
    if (isset(\Drupal::service('extension.list.theme')->getList()['STUDIORA_THEME'])) {
      return [];
    }
    return [
      'STUDIORA_MODULE_theme' => [
        'title' => t('Website theme'),
        'description' => t('Copy the folder STUDIORA_THEME into themes/custom first. It holds the look of this website.'),
        'severity' => RequirementSeverity::Error,
      ],
    ];
  }

}
