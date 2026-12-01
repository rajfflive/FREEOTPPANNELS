(() => {
  const joinBtn = document.getElementById("joinBtn");
  const loginHost = document.getElementById("telegram-login");
  const statusBox = document.getElementById("status");
  const hero = document.querySelector(".hero");
  const unlocked = document.getElementById("unlocked");

  function setStatus(message, kind = "") {
    statusBox.textContent = message;
    statusBox.className = `status ${kind}`;
  }

  async function postJSON(url, body) {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify(body)
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.message || "Request failed.");
    return data;
  }

  window.onTelegramAuth = async (user) => {
    setStatus("Checking your Telegram identity and channel membership…");
    try {
      const result = await postJSON("/api/verify", { auth: user });
      setStatus(result.message, "success");
      hero.classList.add("hidden");
      unlocked.classList.remove("hidden");
      fetch("/api/log", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ event: "access_viewed" })
      }).catch(() => {});
    } catch (error) {
      setStatus(error.message, "error");
    }
  };

  async function init() {
    try {
      const response = await fetch("/api/config", { cache: "no-store" });
      const config = await response.json();
      if (config.inviteUrl) joinBtn.href = config.inviteUrl;
      if (!config.botUsername) {
        loginHost.innerHTML = '<span class="login-placeholder">Admin setup required: set TELEGRAM_BOT_USERNAME in Vercel.</span>';
        return;
      }
      const script = document.createElement("script");
      script.async = true;
      script.src = "https://telegram.org/js/telegram-widget.js?22";
      script.setAttribute("data-telegram-login", config.botUsername);
      script.setAttribute("data-size", "large");
      script.setAttribute("data-userpic", "false");
      script.setAttribute("data-request-access", "write");
      script.setAttribute("data-onauth", "onTelegramAuth(user)");
      loginHost.replaceChildren(script);
    } catch {
      loginHost.innerHTML = '<span class="login-placeholder">Could not load Telegram verification. Refresh and try again.</span>';
    }
  }

  init();
})();
