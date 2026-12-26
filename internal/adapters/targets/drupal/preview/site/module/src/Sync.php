<?php

declare(strict_types=1);

namespace Drupal\studiora_preview;

use Drupal\Core\Database\Database;
use Drupal\user\Entity\User;
use Symfony\Component\DependencyInjection\ContainerInterface;

/**
 * Makes the preview match the project whenever Studiora has built it anew.
 *
 * The design is what counts here: a page changed in the preview goes back to
 * how it is in Studiora. What Studiora did not make is left alone, unless the
 * site has to start again: when its main language changes, or a build does not
 * fit what is there.
 */
final class Sync {

  private const DONE = 'studiora_preview.build';
  private const LOCK = 'studiora_preview';
  private const LANGUAGE = 'studiora_preview.language';
  private const DATABASE = DRUPAL_ROOT . '/sites/default/files/.sqlite';
  private const BUSY = DRUPAL_ROOT . '/sites/default/busy';
  private const TRIED = DRUPAL_ROOT . '/sites/default/started-again';

  public function __construct(private ContainerInterface $container) {}

  /**
   * Whether Studiora wrote a build this site has not taken in.
   */
  public function due(): bool {
    $build = $this->build();
    return $build !== '' && $build !== $this->container->get('state')->get(self::DONE);
  }

  /**
   * Takes in the current build. A second visitor waits for the first.
   */
  public function run(): void {
    $lock = $this->container->get('lock');
    while (!$lock->acquire(self::LOCK, 300)) {
      $lock->wait(self::LOCK, 30);
    }
    try {
      $this->container->get('state')->resetCache();
      if ($this->due()) {
        $build = $this->build();
        touch(self::BUSY);
        $this->takeIn();
        unlink(self::BUSY);
        \Drupal::state()->set(self::DONE, $build);
      }
    }
    finally {
      $lock->release(self::LOCK);
    }
  }

  /**
   * Keeps the empty Drupal that startAgain() returns to.
   */
  public static function keepEmpty(): void {
    copy(self::DATABASE, self::DATABASE . '-empty');
  }

  /**
   * Whether the site cannot turn into the current build step by step.
   *
   * Drupal keeps the language a page was first written in, and a preview that
   * was closed while it took in a build holds only half of it.
   */
  public function mustStartAgain(): bool {
    $language = \Drupal::state()->get(self::LANGUAGE);
    return file_exists(self::BUSY) || $language !== NULL && $language !== $this->language($this->project()['module']);
  }

  /**
   * Goes back to an empty Drupal. The next request brings the project in.
   *
   * @param bool $failed
   *   Because the current build failed, for which this helps only once.
   *
   * @return bool
   *   Whether it did.
   */
  public function startAgain(bool $failed = FALSE): bool {
    if ($failed) {
      if (@file_get_contents(self::TRIED) === $this->build()) {
        return FALSE;
      }
      file_put_contents(self::TRIED, $this->build());
    }
    Database::closeConnection();
    @unlink(self::BUSY);
    return copy(self::DATABASE . '-empty', self::DATABASE);
  }

  /**
   * Remembers a build that failed, so that the site stays usable.
   */
  public function skip(): void {
    @unlink(self::BUSY);
    \Drupal::state()->set(self::DONE, $this->build());
  }

  private function project(): array {
    return json_decode(file_get_contents(DRUPAL_ROOT . '/sites/default/preview.json'), TRUE, 512, JSON_THROW_ON_ERROR);
  }

  private function language(string $module): string {
    $site = json_decode(file_get_contents(DRUPAL_ROOT . "/modules/$module/content/site.json"), TRUE, 512, JSON_THROW_ON_ERROR);
    return $site['languages'][0]['id'] . '/' . $site['languages'][0]['direction'];
  }

  private function build(): string {
    return trim((string) @file_get_contents('/studiora-build/build'));
  }

  private function takeIn(): void {
    $module = $this->project()['module'];
    $this->container->get('extension.list.module')->reset();
    $this->container->get('extension.list.theme')->reset();
    $switcher = $this->container->get('account_switcher');
    $switcher->switchTo(User::load(1));
    try {
      if ($this->container->get('module_handler')->moduleExists($module)) {
        // The project's own importer, as in an export.
        $importer = 'Drupal\\' . $module . '\\Importer';
        $importer::create($this->container)->import(TRUE);
      }
      else {
        $this->container->get('module_installer')->install([$module]);
        \Drupal::messenger()->deleteAll();
      }
    }
    finally {
      $switcher->switchBack();
    }
    \Drupal::state()->set(self::LANGUAGE, $this->language($module));
  }

}
