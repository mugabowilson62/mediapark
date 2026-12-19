(() => {
  const themes = ["sunday-spectrum", "monday-green", "tuesday-pink", "wednesday-blue", "thursday-yellow", "friday-violet", "saturday-brown"];
  const applyDayTheme = () => {
    const theme = themes[new Date().getDay()];
    document.documentElement.dataset.dayTheme = theme;
    const colors = {
      "sunday-spectrum": "#8b5cf6",
      "monday-green": "#16834a",
      "tuesday-pink": "#db6a9f",
      "wednesday-blue": "#347bd4",
      "thursday-yellow": "#c49a22",
      "friday-violet": "#7952c7",
      "saturday-brown": "#815536"
    };
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", colors[theme]);
  };
  applyDayTheme();
  window.setInterval(applyDayTheme, 60_000);
})();