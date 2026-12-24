/* Fate Daily native-build guard.
   Apple 3.1.1 / Google Play Payments: digital subscriptions sold in the
   native app MUST use StoreKit / Play Billing. No Stripe or external
   checkout links may be shown in the native build (US link-out aside,
   we choose the safest path: none). Web build is unaffected. */
(function () {
  var isNative = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform())
    || /[?&]native=1\b/.test(location.search);
  window.FATE_NATIVE = isNative;
  if (!isNative) return;
  document.documentElement.classList.add("native-app");
  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('a[href*="stripe.com"],a[href*="buy.stripe"],[data-external-pay],[data-checkout-interest]')
      .forEach(function (el) { el.remove(); });
    var note = document.getElementById("checkout-note");
    if (note) note.textContent = "Subscriptions are billed through the App Store or Google Play. Manage or cancel anytime in your store subscription settings.";
    var actions = document.getElementById("store-actions");
    if (actions) actions.hidden = false;
    var restore = document.getElementById("restore-purchases");
    if (restore) restore.addEventListener("click", function () {
      var out = document.getElementById("paywall-note");
      var plugin = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.FatePurchases;
      if (plugin && plugin.restore) {
        plugin.restore().then(function (r) {
          out.innerHTML = '<p class="notice">' + (r && r.active ? "Premium restored." : "No active subscription found for this store account.") + "</p>";
        }).catch(function () { out.innerHTML = '<p class="notice">Restore failed. Check you are signed in to the store account that bought Premium, then try again.</p>'; });
      } else {
        out.innerHTML = '<p class="notice">No purchase to restore in this build. Premium subscriptions, when offered, are restored from your App Store or Google Play account.</p>';
      }
    });
  });
})();
