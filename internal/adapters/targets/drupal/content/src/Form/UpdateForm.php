<?php

declare(strict_types=1);

namespace Drupal\STUDIORA_MODULE\Form;

use Drupal\Core\Form\FormBase;
use Drupal\Core\Form\FormStateInterface;
use Drupal\STUDIORA_MODULE\Importer;

/**
 * Brings a newer export of the website into this site.
 */
final class UpdateForm extends FormBase {

  public function getFormId(): string {
    return 'STUDIORA_MODULE_update';
  }

  public function buildForm(array $form, FormStateInterface $form_state): array {
    $form['help'] = [
      '#markup' => '<p>' . $this->t('After you replace the theme and content folders with a newer export, bring its pages, menus and files in here. What you changed in Drupal stays as it is.') . '</p>',
    ];
    $form['replace'] = [
      '#type' => 'checkbox',
      '#title' => $this->t('Also replace what was changed in Drupal'),
      '#description' => $this->t('Pages keep their earlier versions under Revisions. Changes to the menus, the site name and the front page are lost.'),
    ];
    $form['actions'] = ['#type' => 'actions'];
    $form['actions']['submit'] = [
      '#type' => 'submit',
      '#value' => $this->t('Update the website'),
      '#button_type' => 'primary',
    ];
    return $form;
  }

  public function submitForm(array &$form, FormStateInterface $form_state): void {
    $done = Importer::create(\Drupal::getContainer())->import((bool) $form_state->getValue('replace'));
    $this->messenger()->addStatus($this->t('Updated @pages pages and @menus menus.', ['@pages' => $done['pages'], '@menus' => $done['menus']]));
    if ($done['kept']) {
      $this->messenger()->addWarning($this->t('Left as they are because they were changed in Drupal: @names', ['@names' => implode(', ', $done['kept'])]));
    }
  }

}
