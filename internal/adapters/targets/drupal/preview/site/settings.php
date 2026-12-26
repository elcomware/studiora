<?php

/**
 * @file
 * Settings of Studiora's local preview. Never part of an export.
 */

require_once '/studiora/stand-ins.php';

// The server answers while boot.php still prepares Drupal, and nothing else
// may use the database then. A tab of an earlier preview could ask for a page.
if (!defined('STUDIORA_BOOT') && !file_exists(__DIR__ . '/open')) {
  http_response_code(503);
  header('Retry-After: 2');
  exit('The preview is starting. Load this page again in a moment.');
}

$databases['default']['default'] = [
  'driver' => 'sqlite',
  'namespace' => 'Drupal\\sqlite\\Driver\\Database\\sqlite',
  'autoload' => 'core/modules/sqlite/src/Driver/Database/sqlite/',
  // One worker serves the preview, so SQLite needs no file locks. On Windows
  // Playground's stand-in for them stops a site that starts again for good.
  'database' => 'file:/wordpress/sites/default/files/.sqlite?vfs=unix-none',
  'prefix' => '',
  // A write-ahead log needs shared memory, which this PHP does not have.
  'init_commands' => ['wal' => 'PRAGMA journal_mode=DELETE'],
];
$settings['hash_salt'] = trim((string) @file_get_contents(__DIR__ . '/salt'));
$settings['config_sync_directory'] = 'sites/default/files/config';
$settings['file_private_path'] = 'sites/default/private';
$settings['trusted_host_patterns'] = ['^127\.0\.0\.1$', '^localhost$'];
$settings['skip_permissions_hardening'] = TRUE;
$settings['update_free_access'] = FALSE;

// A preview sends no messages and does not look for updates.
$config['system.mail']['interface']['default'] = 'test_mail_collector';
$config['system.cron']['threshold']['autorun'] = 0;
$config['system.logging']['error_level'] = 'verbose';
