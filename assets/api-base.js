/**
 * Where the API lives for the page that is open.
 *
 * These pages are served from two addresses: the Vercel deployment, where /api sits on the
 * same host, and the GitHub Pages copy the teacher already has, where the API is that same
 * Vercel deployment on another origin. One switch here, so both copies behave the same.
 */
(function () {
  var onPages = /\.github\.io$/i.test(location.hostname);
  window.ASHRAF_API_BASE = onPages ? "https://ashraf-demo-six.vercel.app" : "";
  window.ashrafApi = function (path) {
    return window.ASHRAF_API_BASE + path;
  };
})();
