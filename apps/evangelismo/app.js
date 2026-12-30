/*
 * App de Evangelismo — ADB Nova Suíça
 *
 * Justificativa de armazenamento:
 * Usamos localStorage (chave versionada única "adb_ns_evangelismo_v1") porque os
 * dados são apenas texto curto (pequenas listas de contatos e ajustes do aparelho).
 * É síncrono, confiável sem internet nos navegadores de celular e não depende de
 * bibliotecas externas. Todas as leituras/gravações usam try/catch para evitar falhas.
 */
(function () {
  "use strict";

  const STORAGE_KEY = "adb_ns_evangelismo_v1";
  const CONSENT_STATEMENT = "A pessoa aceitou informar estes dados";

  const defaultState = {
    version: 1,
    settings: {
      evangelistName: "",
      destinationPhone: ""
    },
    pending: [],
    sent: []
  };

  let storageLoadWarning = "";
  let state = loadState();
  let editingId = null;
  let confirmCallback = null;
  let lastFocusedElement = null;
  let feedbackTimer = null;

  // DOM refs
  const offlineBanner = document.getElementById("offline-banner");
  const feedbackBanner = document.getElementById("feedback-banner");
  const tabButtons = Array.from(document.querySelectorAll(".tab-btn"));
  const views = {
    novo: document.getElementById("view-novo"),
    pendentes: document.getElementById("view-pendentes"),
    enviados: document.getElementById("view-enviados"),
    ajustes: document.getElementById("view-ajustes")
  };

  const pendingBadge = document.getElementById("pending-badge");
  const pendingHeaderCount = document.getElementById("pending-header-count");
  const sentHeaderCount = document.getElementById("sent-header-count");

  // New contact form
  const contactForm = document.getElementById("contact-form");
  const inputName = document.getElementById("input-name");
  const inputPhone = document.getElementById("input-phone");
  const inputInstagram = document.getElementById("input-instagram");
  const inputConsent = document.getElementById("input-consent");
  const confirmDuplicate = document.getElementById("confirm-duplicate");
  const duplicateWarning = document.getElementById("duplicate-warning");
  const duplicateWarningText = document.getElementById("duplicate-warning-text");
  const errorName = document.getElementById("error-name");
  const errorPhone = document.getElementById("error-phone");
  const errorConsent = document.getElementById("error-consent");

  // Pending view
  const pendingList = document.getElementById("pending-list");
  const pendingEmpty = document.getElementById("pending-empty");
  const btnSendBatch = document.getElementById("btn-send-batch");
  const batchHint = document.getElementById("batch-hint");
  const pendingMissingDest = document.getElementById("pending-missing-dest");
  const btnGoSettingsBanner = document.getElementById("btn-go-settings-banner");

  // Sent view
  const sentList = document.getElementById("sent-list");
  const sentEmpty = document.getElementById("sent-empty");
  const btnClearSent = document.getElementById("btn-clear-sent");

  // Settings form
  const settingsForm = document.getElementById("settings-form");
  const settingsEvangelist = document.getElementById("settings-evangelist");
  const settingsDestination = document.getElementById("settings-destination");
  const errorDestination = document.getElementById("error-destination");

  // Edit modal
  const editModal = document.getElementById("edit-modal");
  const editForm = document.getElementById("edit-form");
  const editName = document.getElementById("edit-name");
  const editPhone = document.getElementById("edit-phone");
  const editInstagram = document.getElementById("edit-instagram");
  const editErrorName = document.getElementById("edit-error-name");
  const editErrorPhone = document.getElementById("edit-error-phone");
  const editDuplicateWarning = document.getElementById("edit-duplicate-warning");
  const editDuplicateWarningText = document.getElementById("edit-duplicate-warning-text");
  const btnEditCancel = document.getElementById("btn-edit-cancel");

  // Confirm modal
  const confirmModal = document.getElementById("confirm-modal");
  const confirmModalTitle = document.getElementById("confirm-modal-title");
  const confirmModalMessage = document.getElementById("confirm-modal-message");
  const btnConfirmAccept = document.getElementById("btn-confirm-accept");
  const btnConfirmCancel = document.getElementById("btn-confirm-cancel");

  /* -------------------- Storage -------------------- */
  function isValidContactRecord(item) {
    return Boolean(
      item &&
      typeof item === "object" &&
      !Array.isArray(item) &&
      typeof item.id === "string" &&
      item.id.trim().length > 0 &&
      typeof item.name === "string" &&
      item.name.trim().length > 0 &&
      typeof item.phoneDigits === "string" &&
      item.phoneDigits.trim().length > 0
    );
  }

  function sanitizeContactList(list) {
    if (!Array.isArray(list)) {
      storageLoadWarning = "Alguns dados salvos neste aparelho estavam em formato inválido e foram ignorados.";
      return [];
    }
    const validItems = list.filter(isValidContactRecord);
    if (validItems.length !== list.length) {
      storageLoadWarning = "Alguns contatos salvos neste aparelho estavam incompletos e foram ignorados.";
    }
    return validItems;
  }

  function loadState() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return cloneDefaultState();
      }
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        storageLoadWarning = "Não foi possível ler os dados salvos anteriormente. Revise sua lista antes de salvar novos contatos.";
        return cloneDefaultState();
      }
      if (parsed.version !== undefined && parsed.version !== 1) {
        storageLoadWarning = "Os dados salvos usavam uma versão diferente. Revise sua lista antes de continuar.";
      }
      return {
        version: 1,
        settings: {
          evangelistName: typeof parsed.settings?.evangelistName === "string"
            ? parsed.settings.evangelistName
            : "",
          destinationPhone: typeof parsed.settings?.destinationPhone === "string"
            ? parsed.settings.destinationPhone
            : ""
        },
        pending: sanitizeContactList(parsed.pending),
        sent: sanitizeContactList(parsed.sent)
      };
    } catch (_err) {
      storageLoadWarning = "Não foi possível ler os dados salvos anteriormente neste aparelho. Eles podem estar corrompidos.";
      return cloneDefaultState();
    }
  }

  function cloneDefaultState() {
    return {
      version: defaultState.version,
      settings: {
        evangelistName: "",
        destinationPhone: ""
      },
      pending: [],
      sent: []
    };
  }

  function snapshotState() {
    return {
      version: state.version,
      settings: Object.assign({}, state.settings),
      pending: state.pending.map((item) => Object.assign({}, item)),
      sent: state.sent.map((item) => Object.assign({}, item))
    };
  }

  function restoreState(snapshot) {
    state = snapshot;
  }

  function saveState() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch (_err) {
      showFeedback("Não foi possível salvar no aparelho. Libere espaço e tente novamente.", "error");
      return false;
    }
  }

  /* -------------------- Helpers -------------------- */
  function onlyDigits(value) {
    return String(value || "").replace(/\D+/g, "");
  }

  function normalizePhoneDigits(value) {
    let digits = onlyDigits(value);
    if ((digits.length === 12 || digits.length === 13) && digits.startsWith("55")) {
      digits = digits.slice(2);
    }
    return digits;
  }

  function formatBrazilianPhone(value) {
    const digits = normalizePhoneDigits(value);
    if (digits.length === 0) {
      return "";
    }
    if (digits.length > 11) {
      return digits;
    }
    if (digits.length <= 2) {
      return "(" + digits;
    }
    const ddd = digits.slice(0, 2);
    const rest = digits.slice(2);
    if (rest.length <= 4) {
      return "(" + ddd + ") " + rest;
    }
    if (rest.length <= 8) {
      return "(" + ddd + ") " + rest.slice(0, 4) + "-" + rest.slice(4);
    }
    return "(" + ddd + ") " + rest.slice(0, 5) + "-" + rest.slice(5, 9);
  }

  function toWhatsAppDigits(value) {
    const raw = onlyDigits(value);
    if (!raw) {
      return "";
    }
    if ((raw.length === 10 || raw.length === 11)) {
      return "55" + raw;
    }
    return raw;
  }

  function isValidPhone(value) {
    const digits = normalizePhoneDigits(value);
    return digits.length === 10 || digits.length === 11;
  }

  function normalizeInstagram(value) {
    let raw = String(value || "").trim();
    if (!raw) {
      return "";
    }
    raw = raw.replace(/^https?:\/\/(?:www\.)?instagram\.com\//i, "");
    raw = raw.replace(/^(?:www\.)?instagram\.com\//i, "");
    raw = raw.split(/[?#]/)[0];
    raw = raw.replace(/^\/+|\/+$/g, "");
    if (raw.includes("/")) {
      raw = raw.split("/")[0];
    }
    const cleaned = raw.replace(/\s+/g, "").replace(/@+/g, "");
    if (!cleaned) {
      return "";
    }
    return "@" + cleaned;
  }

  function formatDateTimePtBr(isoString) {
    if (!isoString) {
      return "";
    }
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) {
      return "";
    }
    const pad = (n) => String(n).padStart(2, "0");
    return (
      pad(date.getDate()) +
      "/" +
      pad(date.getMonth() + 1) +
      "/" +
      date.getFullYear() +
      " " +
      pad(date.getHours()) +
      ":" +
      pad(date.getMinutes())
    );
  }

  function createId() {
    return "c_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 8);
  }

  function getPhoneOccurrences(phoneDigits, excludeId) {
    const targetDigits = normalizePhoneDigits(phoneDigits);
    if (!targetDigits || (targetDigits.length !== 10 && targetDigits.length !== 11)) {
      return { pendingCount: 0, sentCount: 0 };
    }
    let pendingCount = 0;
    let sentCount = 0;
    for (const item of state.pending) {
      if (item.id !== excludeId && normalizePhoneDigits(item.phoneDigits) === targetDigits) {
        pendingCount += 1;
      }
    }
    for (const item of state.sent) {
      if (item.id !== excludeId && normalizePhoneDigits(item.phoneDigits) === targetDigits) {
        sentCount += 1;
      }
    }
    return { pendingCount, sentCount };
  }

  function buildDuplicateMessage(occ) {
    if (occ.pendingCount > 0 && occ.sentCount > 0) {
      return "Já existe um contato com este telefone em Pendentes e em Enviados.";
    }
    if (occ.pendingCount > 0) {
      return "Já existe um contato com este telefone em Pendentes.";
    }
    if (occ.sentCount > 0) {
      return "Já existe um contato com este telefone em Enviados.";
    }
    return "";
  }

  /* -------------------- WhatsApp Messages -------------------- */
  function buildIndividualMessage(contact) {
    const lines = [
      "Novo contato — Evangelismo ADB Nova Suíça",
      "Nome: " + contact.name,
      "WhatsApp: " + formatBrazilianPhone(contact.phoneDigits)
    ];
    if (contact.instagram) {
      lines.push("Instagram: " + contact.instagram);
    }
    lines.push("Data/hora: " + formatDateTimePtBr(contact.createdAt));
    lines.push("Evangelista: " + (contact.evangelistName || "Não informado"));
    lines.push("Atestação: pessoa aceitou informar os dados.");
    return lines.join("\n");
  }

  function buildBatchMessage(contacts) {
    const evangelist = state.settings.evangelistName.trim() || "Não informado";
    const lines = [
      "Contatos — Evangelismo ADB Nova Suíça (" + contacts.length + ")",
      "Evangelista: " + evangelist,
      ""
    ];
    contacts.forEach((contact, index) => {
      const parts = [
        contact.name,
        formatBrazilianPhone(contact.phoneDigits)
      ];
      if (contact.instagram) {
        parts.push(contact.instagram);
      }
      parts.push(formatDateTimePtBr(contact.createdAt));
      parts.push("Aceitou informar os dados");
      lines.push((index + 1) + ". " + parts.join(" | "));
    });
    return lines.join("\n");
  }

  function buildWhatsAppUrl(destinationDigits, messageText) {
    const waDigits = toWhatsAppDigits(destinationDigits);
    return "https://wa.me/" + waDigits + "?text=" + encodeURIComponent(messageText);
  }

  function openWhatsAppUrl(url) {
    window.open(url, "_blank", "noopener,noreferrer");
  }

  /* -------------------- UI Helpers -------------------- */
  function showFeedback(message, type, persistent) {
    if (feedbackTimer) {
      window.clearTimeout(feedbackTimer);
      feedbackTimer = null;
    }
    feedbackBanner.textContent = message;
    feedbackBanner.className = "feedback-banner";
    if (type === "success") {
      feedbackBanner.classList.add("is-success");
    } else if (type === "warning") {
      feedbackBanner.classList.add("is-warning");
    } else if (type === "error") {
      feedbackBanner.classList.add("is-error");
    }
    feedbackBanner.hidden = false;
    if (!persistent) {
      feedbackTimer = window.setTimeout(() => {
        feedbackBanner.hidden = true;
      }, 5000);
    }
  }

  function updateOfflineBanner() {
    offlineBanner.hidden = navigator.onLine !== false;
  }

  function switchTab(tabKey) {
    if (!views[tabKey]) {
      return;
    }
    tabButtons.forEach((btn) => {
      const active = btn.dataset.tab === tabKey;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", active ? "true" : "false");
    });
    Object.entries(views).forEach(([key, section]) => {
      section.hidden = key !== tabKey;
    });
    if (tabKey === "pendentes") {
      renderPending();
    } else if (tabKey === "enviados") {
      renderSent();
    } else if (tabKey === "ajustes") {
      renderSettings();
    }
  }

  function setFieldError(inputEl, errorEl, message) {
    if (message) {
      inputEl.classList.add("is-invalid");
      errorEl.textContent = message;
      errorEl.hidden = false;
    } else {
      inputEl.classList.remove("is-invalid");
      errorEl.textContent = "";
      errorEl.hidden = true;
    }
  }

  function updateLiveDuplicateBanner() {
    const digits = normalizePhoneDigits(inputPhone.value);
    if (digits.length >= 10) {
      const occ = getPhoneOccurrences(digits, null);
      const msg = buildDuplicateMessage(occ);
      if (msg) {
        duplicateWarningText.textContent = msg;
        duplicateWarning.hidden = false;
        return;
      }
    }
    duplicateWarning.hidden = true;
    duplicateWarningText.textContent = "";
    confirmDuplicate.checked = false;
  }

  function updateEditDuplicateBanner() {
    if (!editingId) {
      return;
    }
    const digits = normalizePhoneDigits(editPhone.value);
    if (digits.length >= 10) {
      const occ = getPhoneOccurrences(digits, editingId);
      const msg = buildDuplicateMessage(occ);
      if (msg) {
        editDuplicateWarningText.textContent = msg;
        editDuplicateWarning.hidden = false;
        return;
      }
    }
    editDuplicateWarning.hidden = true;
    editDuplicateWarningText.textContent = "";
  }

  /* -------------------- Modals -------------------- */
  function openConfirmModal(options) {
    lastFocusedElement = document.activeElement;
    confirmModalTitle.textContent = options.title;
    confirmModalMessage.textContent = options.message;
    btnConfirmAccept.textContent = options.acceptLabel;
    btnConfirmCancel.textContent = options.cancelLabel || "Cancelar";
    btnConfirmAccept.className = options.danger
      ? "btn btn-danger btn-block"
      : "btn btn-primary btn-block";
    confirmCallback = options.onAccept;
    confirmModal.hidden = false;
    btnConfirmAccept.focus();
  }

  function closeConfirmModal() {
    confirmModal.hidden = true;
    confirmCallback = null;
    if (lastFocusedElement && typeof lastFocusedElement.focus === "function") {
      lastFocusedElement.focus();
      lastFocusedElement = null;
    }
  }

  function openEditModal(contact) {
    lastFocusedElement = document.activeElement;
    editingId = contact.id;
    editName.value = contact.name;
    editPhone.value = formatBrazilianPhone(contact.phoneDigits);
    editInstagram.value = contact.instagram || "";
    setFieldError(editName, editErrorName, "");
    setFieldError(editPhone, editErrorPhone, "");
    updateEditDuplicateBanner();
    editModal.hidden = false;
    editName.focus();
  }

  function closeEditModal() {
    editModal.hidden = true;
    editingId = null;
    if (lastFocusedElement && typeof lastFocusedElement.focus === "function") {
      lastFocusedElement.focus();
      lastFocusedElement = null;
    }
  }

  /* -------------------- Rendering -------------------- */
  function updateCounters() {
    const pCount = state.pending.length;
    const sCount = state.sent.length;
    pendingBadge.textContent = String(pCount);
    pendingHeaderCount.textContent = String(pCount);
    sentHeaderCount.textContent = String(sCount);
  }

  function createMetaRow(label, value, muted) {
    const p = document.createElement("p");
    p.className = muted ? "contact-meta-row contact-meta-muted" : "contact-meta-row";
    const strong = document.createElement("strong");
    strong.textContent = label + ": ";
    p.appendChild(strong);
    p.appendChild(document.createTextNode(value));
    return p;
  }

  function renderPending() {
    updateCounters();
    pendingList.textContent = "";

    const hasDest = isValidPhone(state.settings.destinationPhone);
    pendingMissingDest.hidden = hasDest || state.pending.length === 0;

    if (state.pending.length >= 2) {
      btnSendBatch.hidden = false;
      btnSendBatch.textContent = "Enviar em lote (" + state.pending.length + ")";
      batchHint.hidden = true;
    } else {
      btnSendBatch.hidden = true;
      if (state.pending.length === 1) {
        batchHint.textContent = "Adicione 2 ou mais contatos pendentes para enviar em lote.";
        batchHint.hidden = false;
      } else {
        batchHint.hidden = true;
      }
    }

    if (state.pending.length === 0) {
      pendingEmpty.hidden = false;
      return;
    }
    pendingEmpty.hidden = true;

    state.pending.forEach((contact) => {
      const card = document.createElement("article");
      card.className = "card contact-card";

      const top = document.createElement("div");
      top.className = "contact-top";

      const title = document.createElement("h3");
      title.className = "contact-name";
      title.textContent = contact.name;
      top.appendChild(title);

      const occ = getPhoneOccurrences(contact.phoneDigits, contact.id);
      if (occ.pendingCount > 0 || occ.sentCount > 0) {
        const dupTag = document.createElement("span");
        dupTag.className = "status-tag is-duplicate";
        dupTag.textContent = "Duplicado";
        top.appendChild(dupTag);
      }

      card.appendChild(top);

      const meta = document.createElement("div");
      meta.className = "contact-meta";
      meta.appendChild(createMetaRow("WhatsApp", formatBrazilianPhone(contact.phoneDigits), false));
      if (contact.instagram) {
        meta.appendChild(createMetaRow("Instagram", contact.instagram, false));
      }
      meta.appendChild(createMetaRow("Salvo em", formatDateTimePtBr(contact.createdAt), true));
      meta.appendChild(createMetaRow("Evangelista", contact.evangelistName || "Não informado", true));
      card.appendChild(meta);

      const actions = document.createElement("div");
      actions.className = "contact-actions";

      const btnSend = document.createElement("button");
      btnSend.type = "button";
      btnSend.className = "btn btn-primary btn-block";
      btnSend.textContent = "Enviar";
      btnSend.addEventListener("click", () => handleSendSingle(contact));
      actions.appendChild(btnSend);

      const secondary = document.createElement("div");
      secondary.className = "contact-actions-secondary";

      const btnEdit = document.createElement("button");
      btnEdit.type = "button";
      btnEdit.className = "btn btn-secondary";
      btnEdit.textContent = "Editar";
      btnEdit.addEventListener("click", () => openEditModal(contact));
      secondary.appendChild(btnEdit);

      const btnDelete = document.createElement("button");
      btnDelete.type = "button";
      btnDelete.className = "btn btn-danger-outline";
      btnDelete.textContent = "Excluir";
      btnDelete.addEventListener("click", () => handleDeletePending(contact));
      secondary.appendChild(btnDelete);

      actions.appendChild(secondary);
      card.appendChild(actions);
      pendingList.appendChild(card);
    });
  }

  function renderSent() {
    updateCounters();
    sentList.textContent = "";

    if (state.sent.length === 0) {
      sentEmpty.hidden = false;
      btnClearSent.hidden = true;
      return;
    }

    sentEmpty.hidden = true;
    btnClearSent.hidden = false;

    state.sent.forEach((contact) => {
      const card = document.createElement("article");
      card.className = "card contact-card";

      const top = document.createElement("div");
      top.className = "contact-top";

      const title = document.createElement("h3");
      title.className = "contact-name";
      title.textContent = contact.name;
      top.appendChild(title);

      const sentTag = document.createElement("span");
      sentTag.className = "status-tag is-sent";
      sentTag.textContent = "Enviado";
      top.appendChild(sentTag);

      card.appendChild(top);

      const meta = document.createElement("div");
      meta.className = "contact-meta";
      meta.appendChild(createMetaRow("WhatsApp", formatBrazilianPhone(contact.phoneDigits), false));
      if (contact.instagram) {
        meta.appendChild(createMetaRow("Instagram", contact.instagram, false));
      }
      meta.appendChild(createMetaRow("Salvo em", formatDateTimePtBr(contact.createdAt), true));
      meta.appendChild(createMetaRow("Confirmado em", formatDateTimePtBr(contact.sentAt), true));
      meta.appendChild(createMetaRow("Evangelista", contact.evangelistName || "Não informado", true));
      card.appendChild(meta);

      sentList.appendChild(card);
    });
  }

  function renderSettings() {
    settingsEvangelist.value = state.settings.evangelistName;
    settingsDestination.value = formatBrazilianPhone(state.settings.destinationPhone);
    setFieldError(settingsDestination, errorDestination, "");
  }

  /* -------------------- Actions -------------------- */
  function promptMissingDestination() {
    openConfirmModal({
      title: "Configure o WhatsApp de destino",
      message: "Antes de enviar, informe em Ajustes o número de WhatsApp que receberá os contatos.",
      acceptLabel: "Ir para Ajustes",
      cancelLabel: "Agora não",
      danger: false,
      onAccept: () => {
        switchTab("ajustes");
      }
    });
  }

  function handleSendSingle(contact) {
    if (!isValidPhone(state.settings.destinationPhone)) {
      promptMissingDestination();
      return;
    }

    const message = buildIndividualMessage(contact);
    const url = buildWhatsAppUrl(state.settings.destinationPhone, message);
    openWhatsAppUrl(url);

    openConfirmModal({
      title: "Você enviou esta mensagem no WhatsApp?",
      message: "O contato de " + contact.name + " só sai de Pendentes depois que você confirmar aqui.",
      acceptLabel: "Sim, marcar como enviado",
      cancelLabel: "Ainda não",
      danger: false,
      onAccept: () => {
        const snapshot = snapshotState();
        const idx = state.pending.findIndex((item) => item.id === contact.id);
        if (idx === -1) {
          return;
        }
        const [moved] = state.pending.splice(idx, 1);
        moved.sentAt = new Date().toISOString();
        state.sent.unshift(moved);
        if (saveState()) {
          renderPending();
          showFeedback("Contato movido para Enviados.", "success");
        } else {
          restoreState(snapshot);
          renderPending();
          renderSent();
        }
      }
    });
  }

  function handleSendBatch() {
    if (state.pending.length === 0) {
      return;
    }
    if (!isValidPhone(state.settings.destinationPhone)) {
      promptMissingDestination();
      return;
    }

    const batchSnapshot = state.pending.slice();
    const message = buildBatchMessage(batchSnapshot);
    const url = buildWhatsAppUrl(state.settings.destinationPhone, message);
    openWhatsAppUrl(url);

    openConfirmModal({
      title: "Você enviou a lista completa no WhatsApp?",
      message: "Todos os " + batchSnapshot.length + " contatos só saem de Pendentes após sua confirmação.",
      acceptLabel: "Sim, mover todos para Enviados",
      cancelLabel: "Manter em Pendentes",
      danger: false,
      onAccept: () => {
        const snapshot = snapshotState();
        const now = new Date().toISOString();
        const movedIds = new Set(batchSnapshot.map((item) => item.id));
        const moved = state.pending
          .filter((item) => movedIds.has(item.id))
          .map((item) => Object.assign({}, item, { sentAt: now }));
        state.pending = state.pending.filter((item) => !movedIds.has(item.id));
        state.sent = moved.concat(state.sent);
        if (saveState()) {
          renderPending();
          showFeedback(moved.length + " contatos movidos para Enviados.", "success");
        } else {
          restoreState(snapshot);
          renderPending();
          renderSent();
        }
      }
    });
  }

  function handleDeletePending(contact) {
    openConfirmModal({
      title: "Excluir contato?",
      message: "Deseja realmente excluir " + contact.name + " de Pendentes?",
      acceptLabel: "Sim, excluir",
      cancelLabel: "Cancelar",
      danger: true,
      onAccept: () => {
        const snapshot = snapshotState();
        state.pending = state.pending.filter((item) => item.id !== contact.id);
        if (saveState()) {
          renderPending();
          showFeedback("Contato excluído.", "success");
        } else {
          restoreState(snapshot);
          renderPending();
        }
      }
    });
  }

  function handleClearSent() {
    if (state.sent.length === 0) {
      return;
    }
    openConfirmModal({
      title: "Limpar histórico?",
      message: "Todos os contatos já enviados serão removidos deste aparelho.",
      acceptLabel: "Sim, limpar histórico",
      cancelLabel: "Cancelar",
      danger: true,
      onAccept: () => {
        const snapshot = snapshotState();
        state.sent = [];
        if (saveState()) {
          renderSent();
          showFeedback("Histórico de enviados limpo.", "success");
        } else {
          restoreState(snapshot);
          renderSent();
        }
      }
    });
  }

  /* -------------------- Event Listeners -------------------- */
  tabButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      switchTab(btn.dataset.tab);
    });
  });

  window.addEventListener("online", updateOfflineBanner);
  window.addEventListener("offline", updateOfflineBanner);

  // Input masks
  inputPhone.addEventListener("input", () => {
    inputPhone.value = formatBrazilianPhone(inputPhone.value);
    setFieldError(inputPhone, errorPhone, "");
    updateLiveDuplicateBanner();
  });

  inputName.addEventListener("input", () => {
    setFieldError(inputName, errorName, "");
  });

  inputInstagram.addEventListener("input", () => {
    inputInstagram.value = normalizeInstagram(inputInstagram.value);
  });

  inputConsent.addEventListener("change", () => {
    if (inputConsent.checked) {
      errorConsent.hidden = true;
      errorConsent.textContent = "";
    }
  });

  editPhone.addEventListener("input", () => {
    editPhone.value = formatBrazilianPhone(editPhone.value);
    setFieldError(editPhone, editErrorPhone, "");
    updateEditDuplicateBanner();
  });

  editName.addEventListener("input", () => {
    setFieldError(editName, editErrorName, "");
  });

  editInstagram.addEventListener("input", () => {
    editInstagram.value = normalizeInstagram(editInstagram.value);
  });

  settingsDestination.addEventListener("input", () => {
    settingsDestination.value = formatBrazilianPhone(settingsDestination.value);
    setFieldError(settingsDestination, errorDestination, "");
  });

  // Save new contact
  contactForm.addEventListener("submit", (event) => {
    event.preventDefault();

    const name = inputName.value.trim();
    const phoneDigits = normalizePhoneDigits(inputPhone.value);
    const instagram = normalizeInstagram(inputInstagram.value);
    const consentAccepted = inputConsent.checked;

    let valid = true;

    if (!name) {
      setFieldError(inputName, errorName, "Informe o nome da pessoa.");
      valid = false;
    } else {
      setFieldError(inputName, errorName, "");
    }

    if (!isValidPhone(phoneDigits)) {
      setFieldError(inputPhone, errorPhone, "Informe um telefone válido com DDD.");
      valid = false;
    } else {
      setFieldError(inputPhone, errorPhone, "");
    }

    if (!consentAccepted) {
      errorConsent.textContent = "Confirme que a pessoa aceitou informar estes dados.";
      errorConsent.hidden = false;
      valid = false;
    } else {
      errorConsent.textContent = "";
      errorConsent.hidden = true;
    }

    if (!valid) {
      return;
    }

    const occ = getPhoneOccurrences(phoneDigits, null);
    if ((occ.pendingCount > 0 || occ.sentCount > 0) && !confirmDuplicate.checked) {
      duplicateWarningText.textContent = buildDuplicateMessage(occ);
      duplicateWarning.hidden = false;
      confirmDuplicate.focus();
      return;
    }

    const now = new Date().toISOString();
    const contact = {
      id: createId(),
      name: name,
      phoneDigits: phoneDigits,
      instagram: instagram,
      createdAt: now,
      evangelistName: state.settings.evangelistName.trim(),
      consentAccepted: true,
      consentAt: now,
      consentStatement: CONSENT_STATEMENT
    };

    const snapshot = snapshotState();
    state.pending.unshift(contact);
    if (!saveState()) {
      restoreState(snapshot);
      updateCounters();
      renderPending();
      return;
    }

    contactForm.reset();
    duplicateWarning.hidden = true;
    duplicateWarningText.textContent = "";
    confirmDuplicate.checked = false;
    updateCounters();
    showFeedback("Contato salvo em Pendentes.", "success");
    inputName.focus();
  });

  // Save edited contact
  editForm.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!editingId) {
      return;
    }

    const name = editName.value.trim();
    const phoneDigits = normalizePhoneDigits(editPhone.value);
    const instagram = normalizeInstagram(editInstagram.value);

    let valid = true;
    if (!name) {
      setFieldError(editName, editErrorName, "Informe o nome da pessoa.");
      valid = false;
    } else {
      setFieldError(editName, editErrorName, "");
    }

    if (!isValidPhone(phoneDigits)) {
      setFieldError(editPhone, editErrorPhone, "Informe um telefone válido com DDD.");
      valid = false;
    } else {
      setFieldError(editPhone, editErrorPhone, "");
    }

    if (!valid) {
      return;
    }

    const idx = state.pending.findIndex((item) => item.id === editingId);
    if (idx === -1) {
      closeEditModal();
      return;
    }

    const snapshot = snapshotState();
    state.pending[idx] = Object.assign({}, state.pending[idx], {
      name: name,
      phoneDigits: phoneDigits,
      instagram: instagram,
      updatedAt: new Date().toISOString()
    });

    if (saveState()) {
      closeEditModal();
      renderPending();
      showFeedback("Contato atualizado.", "success");
    } else {
      restoreState(snapshot);
      renderPending();
    }
  });

  btnEditCancel.addEventListener("click", closeEditModal);

  // Settings submit
  settingsForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const evangelistName = settingsEvangelist.value.trim();
    const rawDest = settingsDestination.value.trim();
    const destDigits = rawDest ? normalizePhoneDigits(rawDest) : "";

    if (rawDest && !isValidPhone(destDigits)) {
      setFieldError(settingsDestination, errorDestination, "Informe um número válido com DDD.");
      return;
    }
    setFieldError(settingsDestination, errorDestination, "");

    const snapshot = snapshotState();
    state.settings.evangelistName = evangelistName;
    state.settings.destinationPhone = destDigits;
    if (saveState()) {
      renderPending();
      showFeedback("Ajustes salvos neste aparelho.", "success");
    } else {
      restoreState(snapshot);
      renderPending();
    }
  });

  // Pending & Sent controls
  btnSendBatch.addEventListener("click", handleSendBatch);
  btnClearSent.addEventListener("click", handleClearSent);
  btnGoSettingsBanner.addEventListener("click", () => switchTab("ajustes"));

  // Confirm modal controls
  btnConfirmAccept.addEventListener("click", () => {
    const cb = confirmCallback;
    closeConfirmModal();
    if (typeof cb === "function") {
      cb();
    }
  });

  btnConfirmCancel.addEventListener("click", closeConfirmModal);

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      if (!confirmModal.hidden) {
        closeConfirmModal();
      } else if (!editModal.hidden) {
        closeEditModal();
      }
    }
  });

  // Close modal when clicking backdrop
  confirmModal.addEventListener("click", (event) => {
    if (event.target === confirmModal) {
      closeConfirmModal();
    }
  });

  editModal.addEventListener("click", (event) => {
    if (event.target === editModal) {
      closeEditModal();
    }
  });

  // Service worker registration for offline use
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch(() => {
        // App remains usable even if offline registration is unavailable
      });
    });
  }

  // Initial render
  updateOfflineBanner();
  updateCounters();
  renderPending();
  renderSent();
  renderSettings();
  if (storageLoadWarning) {
    showFeedback(storageLoadWarning, "warning", true);
  }
})();
