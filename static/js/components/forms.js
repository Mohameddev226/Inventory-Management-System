/*
 * Form behaviour shared by every form.
 *
 * Errors use the shape Django REST framework returns, { field_name: 'message' },
 * with non_field_errors for messages about the form as a whole.
 */
(function (IMS) {
  'use strict';

  const { $, $$ } = IMS;

  function clearError(field) {
    field.classList.remove('has-error');
    const message = $('.field-error', field);
    if (message) message.remove();
    $$('[aria-invalid]', field).forEach(function (input) {
      input.removeAttribute('aria-invalid');
      input.removeAttribute('aria-describedby');
    });
  }

  function setError(field, input, text) {
    clearError(field);
    const message = document.createElement('p');
    message.className = 'field-error';
    message.id = 'error-' + Math.random().toString(36).slice(2, 9);
    message.textContent = text;
    field.classList.add('has-error');
    field.append(message);
    if (input) {
      input.setAttribute('aria-invalid', 'true');
      input.setAttribute('aria-describedby', message.id);
    }
  }

  function values(form) {
    const result = Object.fromEntries(new FormData(form));
    $$('input[type=checkbox][name]', form).forEach((box) => (result[box.name] = box.checked));
    return result;
  }

  function showErrors(form, fields) {
    const general = [];
    Object.entries(fields).forEach(function ([name, text]) {
      const input = form.elements[name];
      const field = input && input.closest && input.closest('.field');
      if (field) setError(field, input, text);
      else general.push(text);
    });

    if (general.length) {
      const alert = document.createElement('div');
      alert.className = 'alert';
      alert.setAttribute('role', 'alert');
      alert.textContent = general.join(' ');
      const place = $('[data-form-alert]', form) || $('.dialog-body', form) || form;
      place.prepend(alert);
    }
    const first = $('[aria-invalid=true]', form);
    if (first) first.focus();
  }

  IMS.forms = {
    values: values,
    setError: setError,
    clearError: clearError,

    clearErrors(form) {
      $$('.has-error', form).forEach(clearError);
      $$('.alert', form).forEach((alert) => alert.remove());
    },

    /* Calls save(values, submitter), blocks double submission and shows validation errors. */
    onSubmit(form, save) {
      let busy = false;
      form.addEventListener('submit', async function (event) {
        event.preventDefault();
        if (busy) return;
        busy = true;
        IMS.forms.clearErrors(form);
        try {
          await save(values(form), event.submitter);
        } catch (error) {
          if (error instanceof IMS.ValidationError) showErrors(form, error.fields);
          else IMS.reportError(error);
        } finally {
          busy = false;
        }
      });
      form.addEventListener('input', function (event) {
        const field = event.target.closest('.field');
        if (field) clearError(field);
      });
    },

    /* Asks before leaving a page with unsaved input. isDirty() decides. */
    confirmLeave(isDirty) {
      window.addEventListener('beforeunload', function (event) {
        if (isDirty()) event.preventDefault();
      });
    }
  };
})((window.IMS = window.IMS || {}));
