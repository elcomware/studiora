<?php

/**
 * @file
 * Settings of Studiora's local preview. Never part of an export.
 */

require_once '/studiora/stand-ins.php';

$databases['default']['default'] = [
  'driver' => 'sqlite',
  'namespace' => 'Drupal\\sqlite\\Driver\\Database\\sqlite',
  'autoload' => 'core/modules/sqlite/src/Driver/Database/sqlite/',
  'database' => 'sites/default/files/.sqlite',
  'prefix' => '',
  // The server's workers cannot share the memory a write-ahead log needs.
  'init_commands' => ['wal' => 'PRAGMA journal_mode=DELETE', 'wait' => 'PRAGMA busy_timeout=20000'],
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
