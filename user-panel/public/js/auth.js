document.addEventListener("DOMContentLoaded", function () {
  const GMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@gmail\.com$/i;
  const PHONE_REGEX = /^\d{10}$/;

  // Password Show/Hide Toggle
  document.querySelectorAll(".password-toggle-btn").forEach((btn) => {
    btn.addEventListener("click", function () {
      const input = document.getElementById(this.getAttribute("data-target"));
      if (!input) return;
      const icon = this.querySelector("i");
      const isPwd = input.type === "password";
      input.type = isPwd ? "text" : "password";
      if (icon) {
        icon.classList.toggle("fa-eye", !isPwd);
        icon.classList.toggle("fa-eye-slash", isPwd);
      }
    });
  });

  // Live Email & Phone validation
  const emailInput = document.getElementById("email");
  const phoneInput = document.getElementById("phone");
  const emailHint = document.getElementById("email-live-hint");
  const phoneHint = document.getElementById("phone-live-hint");

  function validateEmailLive() {
    if (!emailInput) return true;
    const val = emailInput.value.trim();
    const ok = GMAIL_REGEX.test(val);
    if (!val) {
      emailInput.classList.remove("is-valid", "is-invalid");
      if (emailHint) { emailHint.textContent = ""; emailHint.className = "small fw-semibold"; }
      return false;
    }
    emailInput.classList.toggle("is-valid", ok);
    emailInput.classList.toggle("is-invalid", !ok);
    if (emailHint) {
      emailHint.textContent = ok ? "Valid Gmail ✓" : "Must be a valid @gmail.com email";
      emailHint.className = ok ? "small fw-semibold text-success" : "small fw-semibold text-danger";
    }
    return ok;
  }

  function validatePhoneLive() {
    if (!phoneInput) return true;
    phoneInput.value = phoneInput.value.replace(/\D/g, "").slice(0, 10);
    const val = phoneInput.value;
    const ok = PHONE_REGEX.test(val);
    if (!val) {
      phoneInput.classList.remove("is-valid", "is-invalid");
      if (phoneHint) { phoneHint.textContent = ""; phoneHint.className = "small fw-semibold"; }
      return false;
    }
    phoneInput.classList.toggle("is-valid", ok);
    phoneInput.classList.toggle("is-invalid", !ok);
    if (phoneHint) {
      phoneHint.textContent = ok ? "Valid 10-digit number ✓" : `${val.length}/10 digits required`;
      phoneHint.className = ok ? "small fw-semibold text-success" : "small fw-semibold text-danger";
    }
    return ok;
  }

  if (emailInput) emailInput.addEventListener("input", validateEmailLive);
  if (phoneInput) phoneInput.addEventListener("input", validatePhoneLive);

  // Submit Validation
  document.querySelectorAll(".auth-form").forEach((form) => {
    form.addEventListener("submit", function (e) {
      const passwordInput = form.querySelector("#signup-password");
      const confirmInput = form.querySelector("#confirm-password");
      const confirmError = form.querySelector("#confirm-password-error");
      let valid = true;

      if (emailInput && form.contains(emailInput) && !validateEmailLive()) {
        valid = false;
      }
      if (phoneInput && form.contains(phoneInput) && !validatePhoneLive()) {
        valid = false;
      }

      if (passwordInput && confirmInput) {
        const pwdOk =
          passwordInput.value.length >= 6 &&
          /[A-Za-z]/.test(passwordInput.value) &&
          /\d/.test(passwordInput.value);
        if (!pwdOk) {
          passwordInput.classList.add("is-invalid");
          valid = false;
        } else {
          passwordInput.classList.remove("is-invalid");
        }
        if (passwordInput.value !== confirmInput.value) {
          confirmInput.classList.add("is-invalid");
          if (confirmError) {
            confirmError.textContent = "Passwords do not match.";
            confirmError.style.display = "block";
          }
          valid = false;
        } else {
          confirmInput.classList.remove("is-invalid");
          if (confirmError) confirmError.style.display = "none";
        }
      }

      if (!valid || !form.checkValidity()) {
        e.preventDefault();
        e.stopPropagation();
        form.classList.add("was-validated");
        return false;
      }

      const submitBtn = form.querySelector(".auth-submit-btn");
      if (submitBtn) {
        const loadingText = submitBtn.getAttribute("data-loading-text") || "Processing...";
        submitBtn.disabled = true;
        submitBtn.innerHTML = `<span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>${loadingText}`;
      }
    });
  });
});
