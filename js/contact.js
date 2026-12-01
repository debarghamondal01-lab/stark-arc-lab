(function () {
  const form = document.getElementById("contactForm");
  if (!form) return;

  const statusEl = document.getElementById("formStatus");
  const submitBtn = document.getElementById("submitBtn");
  const challengeLabel = document.getElementById("challengeLabel");
  const challengeAnswer = document.getElementById("challengeAnswer");
  const loadedAt = Date.now();

  const numA = Math.floor(Math.random() * 8) + 2;
  const numB = Math.floor(Math.random() * 8) + 2;
  const expectedSum = numA + numB;
  if (challengeLabel) {
    challengeLabel.textContent = "SECURITY CHECK: WHAT IS " + numA + " + " + numB + "?";
  }

  form.addEventListener("submit", async function (e) {
    e.preventDefault();
    statusEl.className = "form-status";
    statusEl.textContent = "ENCRYPTING & VERIFYING TRANSMISSION...";
    submitBtn.disabled = true;

    const payload = {
      name: document.getElementById("name").value.trim(),
      email: document.getElementById("email").value.trim(),
      subject: document.getElementById("subject").value.trim(),
      message: document.getElementById("message").value.trim(),
      company_website: document.getElementById("company_website").value,
      loadedAt: loadedAt,
      challengeA: numA,
      challengeB: numB,
      challengeAnswer: Number(challengeAnswer.value.trim())
    };

    if (payload.challengeAnswer !== expectedSum) {
      statusEl.className = "form-status error";
      statusEl.textContent = "VERIFICATION FAILED: ENTER THE CORRECT SUM.";
      submitBtn.disabled = false;
      return;
    }

    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) {
        statusEl.className = "form-status error";
        statusEl.textContent = data.error || "TRANSMISSION REJECTED BY SERVER.";
        submitBtn.disabled = false;
        return;
      }
      if (window.starkTrack) window.starkTrack("contact_form_submitted", { subject: payload.subject });
      window.location.href = "/thank-you.html";
    } catch (err) {
      statusEl.className = "form-status error";
      statusEl.textContent = "NETWORK ERROR: UNABLE TO REACH SERVER ENDPOINT.";
      submitBtn.disabled = false;
    }
  });
})();