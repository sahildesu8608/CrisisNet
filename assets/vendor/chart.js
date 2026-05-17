/* Offline Chart.js-compatible canvas helper for the CrisisNet demo.
   It supports the small bar and doughnut feature set used by this project. */
(function () {
  class Chart {
    constructor(contextOrCanvas, config) {
      this.canvas = contextOrCanvas.canvas || contextOrCanvas;
      this.ctx = this.canvas.getContext("2d");
      this.config = config;
      this.resizeHandler = () => this.render();
      window.addEventListener("resize", this.resizeHandler);
      this.render();
    }

    destroy() {
      window.removeEventListener("resize", this.resizeHandler);
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    }

    update() {
      this.render();
    }

    prepareCanvas() {
      const ratio = window.devicePixelRatio || 1;
      const width = Math.max(280, this.canvas.parentElement.clientWidth - 12);
      const height = Number(this.canvas.getAttribute("height")) || 260;
      this.canvas.style.width = `${width}px`;
      this.canvas.style.height = `${height}px`;
      this.canvas.width = Math.floor(width * ratio);
      this.canvas.height = Math.floor(height * ratio);
      this.ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      return { width, height };
    }

    render() {
      const { width, height } = this.prepareCanvas();
      this.ctx.clearRect(0, 0, width, height);
      if (this.config.type === "doughnut") {
        this.drawDoughnut(width, height);
      } else {
        this.drawBar(width, height);
      }
    }

    drawDoughnut(width, height) {
      const dataset = this.config.data.datasets[0] || {};
      const values = dataset.data || [];
      const colors = dataset.backgroundColor || [];
      const labels = this.config.data.labels || [];
      const total = values.reduce((sum, value) => sum + Number(value || 0), 0) || 1;
      const radius = Math.min(width, height) * 0.29;
      const centerX = width * 0.36;
      const centerY = height * 0.48;
      let start = -Math.PI / 2;

      values.forEach((value, index) => {
        const slice = (Number(value || 0) / total) * Math.PI * 2;
        this.ctx.beginPath();
        this.ctx.strokeStyle = colors[index] || "#36e6ff";
        this.ctx.lineWidth = 24;
        this.ctx.lineCap = "round";
        this.ctx.arc(centerX, centerY, radius, start, start + slice);
        this.ctx.stroke();
        start += slice;
      });

      this.ctx.fillStyle = this.textColor();
      this.ctx.font = "800 30px Segoe UI, Arial";
      this.ctx.textAlign = "center";
      this.ctx.fillText(String(total), centerX, centerY + 8);
      this.ctx.font = "700 12px Segoe UI, Arial";
      this.ctx.fillStyle = this.mutedColor();
      this.ctx.fillText("reports", centerX, centerY + 30);

      const legendX = width * 0.66;
      let legendY = Math.max(42, height * 0.22);
      labels.forEach((label, index) => {
        this.ctx.fillStyle = colors[index] || "#36e6ff";
        this.ctx.fillRect(legendX, legendY - 9, 12, 12);
        this.ctx.fillStyle = this.textColor();
        this.ctx.font = "700 13px Segoe UI, Arial";
        this.ctx.textAlign = "left";
        this.ctx.fillText(`${label}: ${values[index] || 0}`, legendX + 20, legendY + 2);
        legendY += 28;
      });
    }

    drawBar(width, height) {
      const dataset = this.config.data.datasets[0] || {};
      const values = dataset.data || [];
      const labels = this.config.data.labels || [];
      const colors = dataset.backgroundColor || [];
      const max = Math.max(1, ...values.map((value) => Number(value || 0)));
      const chartTop = 22;
      const chartBottom = height - 54;
      const chartLeft = 32;
      const chartRight = width - 18;
      const barSpace = (chartRight - chartLeft) / Math.max(1, values.length);
      const barWidth = Math.max(18, Math.min(42, barSpace * 0.54));

      this.ctx.strokeStyle = this.gridColor();
      this.ctx.lineWidth = 1;
      for (let i = 0; i < 4; i += 1) {
        const y = chartTop + ((chartBottom - chartTop) / 3) * i;
        this.ctx.beginPath();
        this.ctx.moveTo(chartLeft, y);
        this.ctx.lineTo(chartRight, y);
        this.ctx.stroke();
      }

      values.forEach((value, index) => {
        const numeric = Number(value || 0);
        const barHeight = ((chartBottom - chartTop) * numeric) / max;
        const x = chartLeft + barSpace * index + (barSpace - barWidth) / 2;
        const y = chartBottom - barHeight;
        const gradient = this.ctx.createLinearGradient(0, y, 0, chartBottom);
        gradient.addColorStop(0, colors[index] || "#36e6ff");
        gradient.addColorStop(1, "rgba(54, 230, 255, 0.22)");
        this.ctx.fillStyle = gradient;
        this.ctx.fillRect(x, y, barWidth, Math.max(4, barHeight));

        this.ctx.fillStyle = this.textColor();
        this.ctx.font = "800 12px Segoe UI, Arial";
        this.ctx.textAlign = "center";
        this.ctx.fillText(String(numeric), x + barWidth / 2, y - 8);

        this.ctx.save();
        this.ctx.translate(x + barWidth / 2, chartBottom + 18);
        this.ctx.rotate(-0.35);
        this.ctx.fillStyle = this.mutedColor();
        this.ctx.font = "700 11px Segoe UI, Arial";
        this.ctx.fillText(this.shortLabel(labels[index] || ""), 0, 0);
        this.ctx.restore();
      });
    }

    shortLabel(label) {
      return label.length > 13 ? `${label.slice(0, 12)}...` : label;
    }

    textColor() {
      return getComputedStyle(document.body).getPropertyValue("--text").trim() || "#f4fbff";
    }

    mutedColor() {
      return getComputedStyle(document.body).getPropertyValue("--muted").trim() || "#a8bac8";
    }

    gridColor() {
      return getComputedStyle(document.body).getPropertyValue("--line").trim() || "rgba(142, 232, 255, 0.18)";
    }
  }

  window.Chart = Chart;
}());
