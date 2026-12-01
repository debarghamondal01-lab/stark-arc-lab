(function () {
  const GA_MEASUREMENT_ID = "G-QL4X1N0F3G";

  window.dataLayer = window.dataLayer || [];
  function gtag() {
    window.dataLayer.push(arguments);
  }
  window.gtag = gtag;

  window.starkTrack = function (eventName, params) {
    if (!GA_MEASUREMENT_ID) return;
    gtag("event", eventName, params || {});
  };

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
})();