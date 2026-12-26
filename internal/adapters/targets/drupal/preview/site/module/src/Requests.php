<?php

declare(strict_types=1);

namespace Drupal\studiora_preview;

use Drupal\Core\Session\AccountInterface;
use Drupal\user\Entity\User;
use Symfony\Component\EventDispatcher\EventSubscriberInterface;
use Symfony\Component\HttpFoundation\RedirectResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpKernel\Event\RequestEvent;
use Symfony\Component\HttpKernel\KernelEvents;

/**
 * Brings the project in before a page is shown, and opens the administration.
 */
final class Requests implements EventSubscriberInterface {

  public function __construct(private Sync $sync, private AccountInterface $user) {}

  public static function getSubscribedEvents(): array {
    // Drupal knows who is asking from priority 300 on.
    return [KernelEvents::REQUEST => [['sync', 900], ['signIn', 290]]];
  }

  public function sync(RequestEvent $event): void {
    if (!$event->isMainRequest() || !$event->getRequest()->isMethod('GET') || !$this->sync->due()) {
      return;
    }
    // This request started with the site as it was before.
    $again = new RedirectResponse($this->address($event->getRequest()));
    if ($this->sync->mustStartAgain()) {
      $this->sync->startAgain();
      $this->leave($again);
    }
    try {
      $this->sync->run();
    }
    catch (\Throwable $error) {
      if ($this->sync->startAgain(TRUE)) {
        $this->leave($again);
      }
      $this->sync->skip();
      \Drupal::logger('studiora_preview')->error($error->getMessage());
      \Drupal::messenger()->addError(t('The last change in Studiora could not be shown here: @error', ['@error' => $error->getMessage()]));
    }
    $event->setResponse($again);
  }

  /**
   * Ends the request before Drupal writes to a database that was replaced.
   */
  private function leave(RedirectResponse $response): never {
    $response->send();
    exit;
  }

  /**
   * Opens the administration without asking for a name and a password.
   *
   * The site itself opens as visitors see it.
   */
  public function signIn(RequestEvent $event): void {
    $request = $event->getRequest();
    if (!$event->isMainRequest() || !$request->isMethod('GET') || !$this->user->isAnonymous() ||
      !preg_match('#^(?:/[a-z-]+)?/(admin|user/login)(?:/|$)#', $request->getPathInfo(), $asked)) {
      return;
    }
    user_login_finalize(User::load(1));
    $address = $asked[1] === 'admin' ? $this->address($request) : $request->getSchemeAndHttpHost() . '/admin';
    $event->setResponse(new RedirectResponse($address));
  }

  private function address(Request $request): string {
    return $request->getSchemeAndHttpHost() . $request->getRequestUri();
  }

}
