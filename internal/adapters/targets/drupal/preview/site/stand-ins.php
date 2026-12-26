<?php

/**
 * @file
 * Stand-ins for what the preview's PHP does differently from a web server's.
 *
 * Studiora's private copy of Drupal uses these names where Drupal uses PHP's.
 */

declare(strict_types=1);

// This PHP calls itself a command line tool, for which Drupal has no sessions.
define('STUDIORA_SAPI', isset($_SERVER['REQUEST_METHOD']) ? 'cgi-fcgi' : PHP_SAPI);

/**
 * Replaces Fiber, which stops this PHP.
 *
 * Drupal uses fibers only to load several things in one go. Here each piece
 * simply finishes before the next one starts.
 */
final class StudioraFiber {

  private mixed $result = NULL;
  private bool $started = FALSE;
  private bool $ended = FALSE;

  /**
   * @var callable
   */
  private $work;

  public function __construct(callable $work) {
    $this->work = $work;
  }

  public function start(mixed ...$values): mixed {
    $this->started = TRUE;
    $this->result = ($this->work)(...$values);
    $this->ended = TRUE;
    return NULL;
  }

  public function resume(mixed $value = NULL): mixed {
    return NULL;
  }

  public function throw(\Throwable $error): mixed {
    throw $error;
  }

  public function getReturn(): mixed {
    return $this->result;
  }

  public function isStarted(): bool {
    return $this->started;
  }

  public function isSuspended(): bool {
    return FALSE;
  }

  public function isRunning(): bool {
    return $this->started && !$this->ended;
  }

  public function isTerminated(): bool {
    return $this->ended;
  }

}
