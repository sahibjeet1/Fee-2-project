document.addEventListener("DOMContentLoaded", () => {
  const modal = document.getElementById("auth-modal");
  const title = document.getElementById("auth-title");
  const description = document.querySelector(".auth-description");
  const message = document.getElementById("auth-message");
  const authLinks = document.querySelector(".auth-links");
  const accountMenu = document.querySelector(".account-menu");
  const accountButton = document.getElementById("account-button");
  const accountDropdown = document.getElementById("account-dropdown");
  const accountInitials = document.getElementById("account-initials");
  const accountName = document.getElementById("account-name");
  const logoutButton = document.getElementById("logout-button");
  const logoutMessage = document.getElementById("logout-message");
  const forms = {
    login: document.getElementById("login-form"),
    signup: document.getElementById("signup-form")
  };
  const tabs = document.querySelectorAll("[data-auth-tab]");
  const openButtons = document.querySelectorAll("[data-auth-open]");
  const closeButton = document.getElementById("auth-close");
  let pendingAction = null;
  let isAuthenticated = false;

  function setAccountState(user) {
    isAuthenticated = Boolean(user);
    if (authLinks) authLinks.hidden = isAuthenticated;
    if (accountMenu) accountMenu.hidden = !isAuthenticated;

    if (user) {
      const nameParts = user.name.trim().split(/\s+/).filter(Boolean);
      accountInitials.textContent = nameParts.length > 1
        ? `${nameParts[0][0]}${nameParts[nameParts.length - 1][0]}`.toUpperCase()
        : nameParts[0].slice(0, 2).toUpperCase();
      accountButton.setAttribute("aria-label", `Open account menu for ${user.name}`);
      accountName.textContent = user.name;
    } else {
      setAccountMenuOpen(false);
    }
  }

  function setAccountMenuOpen(isOpen) {
    accountDropdown.hidden = !isOpen;
    accountButton.setAttribute("aria-expanded", String(isOpen));
  }

  function setMode(mode) {
    const isSignup = mode === "signup";
    forms.login.hidden = isSignup;
    forms.signup.hidden = !isSignup;
    title.textContent = isSignup ? "Create your account" : "Welcome back";
    description.textContent = isSignup
      ? "Join us for something delicious."
      : "Enter your details to continue.";
    message.textContent = "";
    tabs.forEach(tab => {
      const active = tab.dataset.authTab === mode;
      tab.classList.toggle("is-active", active);
      tab.setAttribute("aria-selected", String(active));
    });
  }

  function openModal(mode) {
    setMode(mode);
    modal.hidden = false;
    document.body.classList.add("auth-open");
    forms[mode].querySelector("input").focus();
  }

  function closeModal() {
    modal.hidden = true;
    document.body.classList.remove("auth-open");
  }

  async function submitAuthForm(form, mode) {
    const submitButton = form.querySelector('button[type="submit"]');
    submitButton.disabled = true;
    message.textContent = "";

    const body = Object.fromEntries(new FormData(form));
    try {
      const response = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Unable to sign in.");

      setAccountState(result.user);
      Object.values(forms).forEach(accountForm => accountForm.reset());
      closeModal();

      const action = pendingAction;
      pendingAction = null;
      if (action) action.click();
    } catch (error) {
      message.textContent = error.message || "Could not connect to the server. Please try again.";
    } finally {
      submitButton.disabled = false;
    }
  }

  openButtons.forEach(button => {
    button.addEventListener("click", () => openModal(button.dataset.authOpen));
  });
  tabs.forEach(tab => {
    tab.addEventListener("click", () => setMode(tab.dataset.authTab));
  });
  closeButton.addEventListener("click", closeModal);
  accountButton.addEventListener("click", () => {
    setAccountMenuOpen(accountDropdown.hidden);
  });
  logoutButton.addEventListener("click", async () => {
    logoutButton.disabled = true;
    logoutMessage.textContent = "";
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Unable to log out.");
      pendingAction = null;
      setAccountState(null);
    } catch (error) {
      logoutMessage.textContent = error.message || "Could not connect to the server. Please try again.";
    } finally {
      logoutButton.disabled = false;
    }
  });
  document.addEventListener("click", event => {
    if (event.target instanceof Node && !accountMenu.contains(event.target)) {
      setAccountMenuOpen(false);
    }
  });
  modal.addEventListener("click", event => {
    if (event.target === modal) closeModal();
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && !modal.hidden) closeModal();
    if (event.key === "Escape" && !accountDropdown.hidden) setAccountMenuOpen(false);
  });

  document.addEventListener("click", event => {
    const target = event.target;
    if (!(target instanceof Element)) return;

    const action = target.closest("a[href], button");
    if (
      !action ||
      modal.contains(action) ||
      action.matches("[data-auth-open]") ||
      isAuthenticated
    ) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    pendingAction = action;
    openModal("login");
  }, true);

  Object.entries(forms).forEach(([mode, form]) => {
    form.addEventListener("submit", event => {
      event.preventDefault();
      if (form.reportValidity()) submitAuthForm(form, mode);
    });
  });

  fetch("/api/auth/me")
    .then(async response => {
      if (response.status === 401) return null;
      if (!response.ok) {
        throw new Error("Unable to check the current sign-in session.");
      }
      const result = await response.json();
      return result.user;
    })
    .then(setAccountState)
    .catch(error => {
      console.error("Unable to check the current sign-in session.", error);
    });
});
