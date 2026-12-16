'use strict';

/* =========================================================
   Студия «Форма» — локальная логика заявки.

   Отправки нет: форма проверяет поля в браузере и показывает
   статус. Приём писем подключим отдельным шагом при публикации —
   адрес будет лежать в пустом атрибуте data-endpoint формы.

   Единственный источник данных о форматах — data-атрибуты
   карточек (.format-card): data-format, data-name, data-price.
   Из них рисуются текст карточек, сводки «ваш выбор»
   и скрытые поля формы.
   ========================================================= */

document.addEventListener('DOMContentLoaded', function () {
  const form = document.getElementById('request-form');
  if (!form) return;

  const cards = Array.from(document.querySelectorAll('.format-card'));
  const radios = cards
    .map(function (card) { return card.querySelector('input[type="radio"]'); })
    .filter(Boolean);

  const pickerValue = document.getElementById('picker-current-value');
  const formValue = document.getElementById('form-choice-value');
  const formatField = document.getElementById('field-format');
  const priceField = document.getElementById('field-price');
  const nameInput = document.getElementById('name');
  const contactInput = document.getElementById('contact');
  const statusEl = document.getElementById('form-status');
  const formatError = document.getElementById('format-error');
  const nameError = document.getElementById('name-error');
  const contactError = document.getElementById('contact-error');

  function formatPrice(price) {
    return Number(price).toLocaleString('ru-RU') + ' ₽';
  }

  // 1. Один источник: имя и цена на карточках берутся из data-атрибутов.
  cards.forEach(function (card) {
    const nameEl = card.querySelector('.format-card__name');
    const priceEl = card.querySelector('.format-card__price');
    if (nameEl) nameEl.textContent = card.dataset.name;
    if (priceEl) priceEl.textContent = formatPrice(card.dataset.price);
  });

  function selectedCard() {
    const checked = radios.find(function (radio) { return radio.checked; });
    return checked ? checked.closest('.format-card') : null;
  }

  // Текущий формат и цена — сразу после смены, из одного источника.
  function renderChoice() {
    const card = selectedCard();
    const text = card
      ? card.dataset.name + ' · ' + formatPrice(card.dataset.price)
      : 'Формат не выбран';

    if (pickerValue) pickerValue.textContent = text;
    if (formValue) formValue.textContent = text;
    if (formatField) formatField.value = card ? card.dataset.format : '';
    if (priceField) priceField.value = card ? card.dataset.price : '';
  }

  // Прежний статус очищается при любом изменении выбора или полей.
  function clearStatus() {
    if (statusEl) statusEl.textContent = '';
  }

  function clearError(errorEl, input) {
    if (errorEl) errorEl.hidden = true;
    if (input) input.removeAttribute('aria-invalid');
  }

  function showError(errorEl, input) {
    if (errorEl) errorEl.hidden = false;
    if (input) input.setAttribute('aria-invalid', 'true');
  }

  // Смена формата (мышь и стрелки с клавиатуры — событие change).
  // Как только формат выбран — сразу ведём покупателя вниз,
  // к блоку отправки заявки (в нём видно «ваш выбор»).
  radios.forEach(function (radio) {
    radio.addEventListener('change', function () {
      renderChoice();
      clearStatus();
      clearError(formatError);
      const requestSection = document.getElementById('request');
      if (requestSection) requestSection.scrollIntoView();
    });
  });

  // Правка полей: снимаем статус и ошибку того поля, что правят.
  form.addEventListener('input', function (event) {
    clearStatus();
    if (event.target === nameInput) clearError(nameError, nameInput);
    if (event.target === contactInput) clearError(contactError, contactInput);
  });

  // Отправка: формат → имя → контакт, значения после trim().
  // Ошибка встаёт рядом с пропущенным местом, фокус — на первом пропуске.
  form.addEventListener('submit', function (event) {
    event.preventDefault();

    const card = selectedCard();
    const name = nameInput.value.trim();
    const contact = contactInput.value.trim();

    clearStatus();

    if (!card) {
      clearError(nameError, nameInput);
      clearError(contactError, contactInput);
      showError(formatError);
      if (radios[0]) radios[0].focus();
      return;
    }
    clearError(formatError);

    if (!name) {
      clearError(contactError, contactInput);
      showError(nameError, nameInput);
      nameInput.focus();
      return;
    }
    clearError(nameError, nameInput);

    if (!contact) {
      showError(contactError, contactInput);
      contactInput.focus();
      return;
    }
    clearError(contactError, contactInput);

    // Данные заявки. Netlify Forms (data-endpoint пуст): имя формы и honeypot.
    // Web3Forms (заданы data-endpoint и data-access-key): ключ, тема и honeypot.
    const payload = {
      format: card.dataset.name,
      price: formatPrice(card.dataset.price),
      name: name,
      contact: contact
    };
    if (form.dataset.accessKey) {
      payload.access_key = form.dataset.accessKey;
      payload.subject = 'Заявка на занятие по керамике';
      payload.botcheck = '';
    } else {
      payload['form-name'] = 'zayavka';
      payload['bot-field'] = '';
    }

    // Локальный просмотр (file:// и localhost): отправки нет.
    const isLocalView =
      location.protocol === 'file:' ||
      location.hostname === '' ||
      location.hostname === 'localhost' ||
      location.hostname === '127.0.0.1';

    if (isLocalView) {
      statusEl.textContent = 'Поля заполнены. В локальном просмотре заявка не отправляется';
      console.log('Заявка (локально, не отправлена):', payload);
      return;
    }

    // Опубликованный сайт: адрес отправки — data-endpoint, иначе текущая страница (Netlify Forms).
    const endpoint = form.dataset.endpoint || window.location.pathname;
    const submitBtn = form.querySelector('.form__submit');
    if (submitBtn) submitBtn.disabled = true;

    fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(payload).toString()
    })
      .then(function (response) {
        if (!response.ok) throw new Error('HTTP ' + response.status);
        statusEl.textContent = 'Заявка отправлена. Мы свяжемся с вами и предложим время.';
        console.log('Заявка отправлена:', payload);
      })
      .catch(function () {
        statusEl.textContent = 'Не удалось отправить заявку. Попробуйте позже.';
        console.error('Ошибка отправки заявки');
      })
      .finally(function () {
        if (submitBtn) submitBtn.disabled = false;
      });
  });

  renderChoice();

  // На нестабильной сети картинка может оборваться при докачке:
  // при ошибке загрузки повторяем запрос (не более двух раз).
  Array.prototype.forEach.call(document.images, function (img) {
    var attempts = 0;
    var retry = function () {
      if (attempts >= 2) return;
      attempts += 1;
      window.setTimeout(function () {
        img.src = img.src.split('?')[0] + '?retry=' + String(attempts);
      }, 1500 * attempts);
    };
    img.addEventListener('error', retry);
    // картинка могла упасть до того, как мы повесили слушатель
    if (img.complete && img.naturalWidth === 0) retry();
  });
});
