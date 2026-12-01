(function () {
  // Replace G-XXXXXXXXXX with your real Google Analytics 4 Measurement ID
  const GA_MEASUREMENT_ID = "G-XXXXXXXXXX";

  window.dataLayer = window.dataLayer || [];
  function gtag() {
    window.dataLayer.push(arguments);
  }
  window.gtag = gtag;

  window.starkTrack = function (eventName, params) {
    if (!GA_MEASUREMENT_ID || GA_MEASUREMENT_ID === "G-XXXXXXXXXX") return;
    gtag("event", eventName, params || {});
  };

  if (GA_MEASUREMENT_ID && GA_MEASUREMENT_ID !== "G-XXXXXXXXXX") {
    const script = document.createElement("script");
    script.async = true;
    script.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(GA_MEASUREMENT_ID);
    document.head.appendChild(script);

    gtag("js", new Date());
    gtag("config", GA_MEASUREMENT_ID, {
      anonymize_ip: true,
      page_title: document.title,
      page_path: window.location.pathname
    });
  }
})();