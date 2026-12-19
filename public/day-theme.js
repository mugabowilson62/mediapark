(() => {
  const themes = ["sunday-spectrum", "monday-green", "tuesday-pink", "wednesday-blue", "thursday-yellow", "friday-violet", "saturday-brown"];
  const colors = {
    "sunday-spectrum": "#8b5cf6", "monday-green": "#16834a", "tuesday-pink": "#db6a9f",
    "wednesday-blue": "#347bd4", "thursday-yellow": "#c49a22", "friday-violet": "#7952c7",
    "saturday-brown": "#815536"
  };
  const applyTheme = () => {
    let choice = "auto";
    try { choice = localStorage.getItem("mediapark:theme") || "auto"; } catch { /* Use automatic theme. */ }
    const theme = choice === "auto" ? themes[new Date().getDay()] : choice;
    document.documentElement.dataset.dayTheme = theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", colors[theme] || colors["monday-green"]);
  };
  applyTheme();
  window.setInterval(applyTheme, 60_000);
})();