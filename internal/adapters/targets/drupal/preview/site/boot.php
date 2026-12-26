<?php

/**
 * @file
 * Prepares the preview before its first page: installs Drupal once, then
 * brings in the project.
 */

declare(strict_types=1);

use Drupal\Core\DrupalKernel;
use Symfony\Component\HttpFoundation\Request;

// See settings.php.
const STUDIORA_BOOT = TRUE;

ini_set('memory_limit', '512M');
set_time_limit(0);
chdir('/wordpress');
$preview = json_decode(file_get_contents('/wordpress/sites/default/preview.json'), TRUE, 512, JSON_THROW_ON_ERROR);
$loader = require 'autoload.php';
$ready = '/wordpress/sites/default/installed';

$new = !file_exists($ready);
if ($new) {
  // What an interrupted first start left behind.
  foreach (glob('sites/default/files/.sqlite*') as $file) {
    unlink($file);
  }
  is_dir('sites/default/files') || mkdir('sites/default/files', 0775, TRUE);
  // The installer insists on this file, although settings.php is ready.
  copy('core/assets/scaffold/files/default.settings.php', 'sites/default/default.settings.php');
  require_once 'core/includes/install.core.inc';
  install_drupal($loader, [
    'interactive' => FALSE,
    'site_path' => 'sites/default',
    'parameters' => ['profile' => 'standard', 'langcode' => 'en'],
    'forms' => [
      'install_configure_form' => [
        'site_name' => $preview['name'],
        'site_mail' => 'preview@example.com',
        'account' => [
          'name' => 'admin',
          'mail' => 'admin@example.com',
          'pass' => ['pass1' => 'password', 'pass2' => 'password'],
        ],
        'enable_update_status_module' => NULL,
        'enable_update_status_emails' => NULL,
      ],
    ],
  ]);
}

$request = Request::create('http://127.0.0.1/', 'GET', [], [], [], ['SCRIPT_NAME' => '/index.php', 'SCRIPT_FILENAME' => '/wordpress/index.php']);
$kernel = DrupalKernel::createFromRequest($request, $loader, 'prod');
$kernel->boot();
$kernel->preHandle($request);
// Kept pages would hide a change made in Studiora.
\Drupal::service('module_installer')->uninstall(['page_cache']);
\Drupal::service('module_installer')->install(['studiora_preview']);
$sync = \Drupal::service('studiora_preview.sync');
if ($new) {
  $sync::keepEmpty();
  touch($ready);
}
if ($sync->mustStartAgain()) {
  $sync->startAgain();
  touch('/wordpress/sites/default/open');
  exit;
}
try {
  $sync->run();
}
catch (\Throwable $error) {
  // The next start then tries again from an empty Drupal.
  $sync->startAgain();
  throw $error;
}
touch('/wordpress/sites/default/open');
