class IncidentReport {
  constructor({
    id,
    name,
    type,
    location,
    severity,
    description,
    image = "",
    time,
    emergency,
    status
  }) {
    this.id = id || IncidentReport.createId();
    this.name = name.trim();
    this.type = type;
    this.location = location.trim();
    this.severity = severity;
    this.description = description.trim();
    this.image = image;
    this.time = time;
    this.emergency = emergency;
    this.status = status || this.calculateStatus();
  }

  static createId() {
    if (window.crypto && window.crypto.randomUUID) {
      return window.crypto.randomUUID();
    }
    return `incident-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  }

  static tokenize(value) {
    return value
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((token) => token.length > 2);
  }

  calculateStatus() {
    if (this.emergency === "Yes") return "Emergency";
    if (this.severity === "dangerous") return "Active";
    if (this.severity === "medium") return "Monitoring";
    return "Safe";
  }

  get severityLabel() {
    const labels = {
      safe: "Safe",
      medium: "Medium",
      dangerous: "Dangerous"
    };
    return labels[this.severity] || "Unknown";
  }

  get readableTime() {
    return AppUtils.formatDate(this.time);
  }

  matchesRoute(start, destination) {
    const routeText = `${start} ${destination}`;
    const routeTokens = IncidentReport.tokenize(routeText);
    const locationText = this.location.toLowerCase();
    const locationTokens = IncidentReport.tokenize(this.location);

    if (!routeTokens.length) return false;

    return routeTokens.some((token) => locationText.includes(token))
      || locationTokens.some((token) => routeText.toLowerCase().includes(token));
  }
}

class IncidentStore {
  constructor(storageKey = "crisisnetReports") {
    this.storageKey = storageKey;
    this.seedSampleData();
  }

  seedSampleData() {
    if (localStorage.getItem(this.storageKey)) return;

    const samples = [
      {
        name: "Asha Mehra",
        type: "Traffic Jam",
        location: "Metro Highway",
        severity: "medium",
        description: "Dense traffic has slowed the eastbound lane near the Metro Highway service road.",
        time: AppUtils.dateTimeHoursAgo(1),
        emergency: "No"
      },
      {
        name: "Rohan Nair",
        type: "Flood",
        location: "Central Area",
        severity: "dangerous",
        description: "Waterlogging is rising near Central Area junction. Small vehicles should avoid the underpass.",
        time: AppUtils.dateTimeHoursAgo(3),
        emergency: "Yes"
      },
      {
        name: "City Volunteer",
        type: "Road Blockage",
        location: "Riverside Bridge",
        severity: "dangerous",
        description: "Partial road blockage on Riverside Bridge after a stalled transport vehicle.",
        time: AppUtils.dateTimeHoursAgo(4),
        emergency: "No"
      },
      {
        name: "Maya Sen",
        type: "Medical Emergency",
        location: "North Market",
        severity: "dangerous",
        description: "Medical support requested near North Market gate. Crowd is forming around the incident area.",
        time: AppUtils.dateTimeHoursAgo(2),
        emergency: "Yes"
      },
      {
        name: "Transit Watch",
        type: "Accident",
        location: "Lakeside Road",
        severity: "medium",
        description: "Minor two-wheeler accident reported. Traffic police are diverting vehicles to the inner lane.",
        time: AppUtils.dateTimeHoursAgo(6),
        emergency: "No"
      },
      {
        name: "Safety Team",
        type: "Other",
        location: "Civic Center",
        severity: "safe",
        description: "Civic Center route has been checked and is currently clear for travel.",
        time: AppUtils.dateTimeHoursAgo(8),
        emergency: "No"
      }
    ].map((sample) => new IncidentReport(sample));

    this.saveReports(samples);
  }

  getReports() {
    try {
      const rawReports = JSON.parse(localStorage.getItem(this.storageKey)) || [];
      return rawReports
        .map((report) => new IncidentReport(report))
        .sort((a, b) => new Date(b.time) - new Date(a.time));
    } catch (error) {
      console.warn("Could not read incident reports.", error);
      return [];
    }
  }

  saveReports(reports) {
    localStorage.setItem(this.storageKey, JSON.stringify(reports));
  }

  addReport(report) {
    const reports = this.getReports();
    reports.unshift(report);
    this.saveReports(reports);
  }
}

class NotificationSystem {
  constructor(container) {
    this.container = container;
  }

  notify({ title, message, type = "success" }) {
    const toast = document.createElement("div");
    const icon = type === "danger" ? "icon-report" : type === "warning" ? "icon-bell" : "icon-shield";
    toast.className = `toast ${type}`;
    toast.innerHTML = `
      <svg class="icon"><use href="#${icon}"></use></svg>
      <div>
        <strong>${AppUtils.escapeHTML(title)}</strong>
        <p>${AppUtils.escapeHTML(message)}</p>
      </div>
      <button class="icon-button" type="button" aria-label="Dismiss notification">
        <svg class="icon"><use href="#icon-x"></use></svg>
      </button>
    `;

    const closeButton = toast.querySelector("button");
    closeButton.addEventListener("click", () => this.removeToast(toast));
    this.container.appendChild(toast);
    window.setTimeout(() => this.removeToast(toast), 5200);
  }

  removeToast(toast) {
    toast.style.opacity = "0";
    toast.style.transform = "translateY(10px)";
    window.setTimeout(() => toast.remove(), 220);
  }
}

class Dashboard {
  constructor(store) {
    this.store = store;
    this.searchInput = document.querySelector("#dashboardSearch");
    this.typeFilter = document.querySelector("#typeFilter");
    this.dashboardList = document.querySelector("#dashboardList");
    this.recentFeed = document.querySelector("#recentFeed");
    this.reportsList = document.querySelector("#reportsList");
    this.severityChart = null;
    this.typeChart = null;
    this.counterValues = {
      total: 0,
      emergencies: 0,
      safezones: 0,
      riskareas: 0
    };
    this.bindEvents();
  }

  bindEvents() {
    this.searchInput.addEventListener("input", () => this.render());
    this.typeFilter.addEventListener("change", () => this.render());
  }

  render() {
    const reports = this.store.getReports();
    const filteredReports = this.getFilteredReports(reports);
    this.renderReportCards(reports);
    this.renderDashboardList(filteredReports);
    this.renderRecentFeed(reports);
    this.renderStats(reports);
    this.renderCharts(reports);
  }

  getFilteredReports(reports) {
    const query = this.searchInput.value.trim().toLowerCase();
    const selectedType = this.typeFilter.value;

    return reports.filter((report) => {
      const matchesType = selectedType === "all" || report.type === selectedType;
      const searchable = `${report.type} ${report.location} ${report.description} ${report.name}`.toLowerCase();
      const matchesSearch = !query || searchable.includes(query);
      return matchesType && matchesSearch;
    });
  }

  renderReportCards(reports) {
    this.reportsList.innerHTML = reports
      .map((report) => Dashboard.incidentCardTemplate(report))
      .join("");
  }

  renderDashboardList(reports) {
    if (!reports.length) {
      this.dashboardList.innerHTML = Dashboard.emptyMessage("No incidents match the current search.");
      return;
    }

    this.dashboardList.innerHTML = reports
      .map((report) => `
        <article class="dashboard-alert severity-${report.severity}">
          <div class="dashboard-alert-top">
            <div>
              <h4>${AppUtils.escapeHTML(report.type)}</h4>
              <p>${AppUtils.escapeHTML(report.location)}</p>
            </div>
            <span class="badge ${report.severity}">${report.severityLabel}</span>
          </div>
          <p>${AppUtils.escapeHTML(report.description)}</p>
          <div class="meta-row">
            <span class="badge">${report.readableTime}</span>
            <span class="badge ${report.emergency === "Yes" ? "emergency" : ""}">${report.status}</span>
          </div>
        </article>
      `)
      .join("");
  }

  renderRecentFeed(reports) {
    this.recentFeed.innerHTML = reports.slice(0, 5)
      .map((report) => `
        <article class="feed-item">
          <h4>${AppUtils.escapeHTML(report.name)}</h4>
          <p>reported <strong>${AppUtils.escapeHTML(report.type)}</strong> near ${AppUtils.escapeHTML(report.location)}.</p>
          <div class="feed-meta">
            <span>${AppUtils.relativeTime(report.time)}</span>
            <span>${report.severityLabel}</span>
          </div>
        </article>
      `)
      .join("");
  }

  renderStats(reports) {
    const stats = Dashboard.calculateStats(reports);
    Object.entries(stats).forEach(([key, value]) => {
      document.querySelectorAll(`[data-counter="${key}"]`).forEach((element) => {
        this.animateCounter(element, this.counterValues[key] || 0, value);
      });
      this.counterValues[key] = value;
    });

    document.querySelectorAll("[data-dashboard-total]").forEach((element) => {
      element.textContent = String(stats.total);
    });
    document.querySelectorAll("[data-dashboard-emergencies]").forEach((element) => {
      element.textContent = String(stats.emergencies);
    });
    document.querySelectorAll("[data-dashboard-safezones]").forEach((element) => {
      element.textContent = String(stats.safezones);
    });
  }

  renderCharts(reports) {
    const severityCounts = Dashboard.countBy(reports, "severity");
    const typeCounts = Dashboard.countBy(reports, "type");
    const severityData = [
      severityCounts.safe || 0,
      severityCounts.medium || 0,
      severityCounts.dangerous || 0
    ];
    const typeLabels = Object.keys(typeCounts);
    const typeData = Object.values(typeCounts);

    if (this.severityChart) this.severityChart.destroy();
    if (this.typeChart) this.typeChart.destroy();

    this.severityChart = new Chart(document.querySelector("#severityChart"), {
      type: "doughnut",
      data: {
        labels: ["Safe", "Medium", "Dangerous"],
        datasets: [{
          data: severityData,
          backgroundColor: ["#28f0a0", "#ffad3d", "#ff4d5e"]
        }]
      }
    });

    this.typeChart = new Chart(document.querySelector("#typeChart"), {
      type: "bar",
      data: {
        labels: typeLabels,
        datasets: [{
          data: typeData,
          backgroundColor: ["#36e6ff", "#ffad3d", "#ff4d5e", "#28f0a0", "#a873ff", "#4a7dff", "#f4fbff"]
        }]
      }
    });
  }

  animateCounter(element, from, to) {
    const duration = 650;
    const start = performance.now();
    const run = (time) => {
      const progress = Math.min((time - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      element.textContent = String(Math.round(from + (to - from) * eased));
      if (progress < 1) requestAnimationFrame(run);
    };
    requestAnimationFrame(run);
  }

  static calculateStats(reports) {
    return {
      total: reports.length,
      emergencies: reports.filter((report) => report.emergency === "Yes" || report.status === "Emergency").length,
      safezones: reports.filter((report) => report.severity === "safe").length,
      riskareas: reports.filter((report) => report.severity === "dangerous").length
    };
  }

  static countBy(reports, key) {
    return reports.reduce((counts, report) => {
      const label = report[key] || "Other";
      counts[label] = (counts[label] || 0) + 1;
      return counts;
    }, {});
  }

  static incidentCardTemplate(report) {
    const image = report.image && report.image.startsWith("data:image/")
      ? `<img class="report-thumb" src="${report.image}" alt="Uploaded image for ${AppUtils.escapeHTML(report.type)}">`
      : "";

    return `
      <article class="incident-card severity-${report.severity}">
        <div class="incident-topline">
          <div>
            <h4>${AppUtils.escapeHTML(report.type)}</h4>
            <p>${AppUtils.escapeHTML(report.location)}</p>
          </div>
          <span class="badge ${report.severity}">${report.severityLabel}</span>
        </div>
        <p>${AppUtils.escapeHTML(report.description)}</p>
        ${image}
        <div class="meta-row">
          <span class="badge">${report.readableTime}</span>
          <span class="badge ${report.emergency === "Yes" ? "emergency" : ""}">${report.status}</span>
        </div>
      </article>
    `;
  }

  static emptyMessage(message) {
    return `
      <article class="empty-state">
        <svg class="icon"><use href="#icon-search"></use></svg>
        <h3>No matching reports</h3>
        <p>${AppUtils.escapeHTML(message)}</p>
      </article>
    `;
  }
}

class RouteChecker {
  constructor(store, notificationSystem) {
    this.store = store;
    this.notificationSystem = notificationSystem;
    this.form = document.querySelector("#routeForm");
    this.results = document.querySelector("#routeResults");
    this.bindEvents();
  }

  bindEvents() {
    this.form.addEventListener("submit", (event) => {
      event.preventDefault();
      const start = document.querySelector("#startLocation").value.trim();
      const destination = document.querySelector("#destinationLocation").value.trim();
      if (!start || !destination) {
        this.notificationSystem.notify({
          title: "Route details missing",
          message: "Enter both starting location and destination.",
          type: "warning"
        });
        return;
      }
      this.analyze(start, destination);
    });
  }

  analyze(start, destination) {
    this.renderLoading(start, destination);
    window.setTimeout(() => {
      const incidents = this.store.getReports()
        .filter((report) => report.severity !== "safe")
        .filter((report) => report.matchesRoute(start, destination));
      this.renderResult(start, destination, incidents);
    }, 1200);
  }

  renderLoading(start, destination) {
    this.results.innerHTML = `
      <div class="route-loading">
        <h3>Analyzing route safety</h3>
        <p>Scanning stored incident reports between ${AppUtils.escapeHTML(start)} and ${AppUtils.escapeHTML(destination)}.</p>
        <div class="route-loading-bar"><span></span></div>
      </div>
    `;
  }

  renderResult(start, destination, incidents) {
    const hasDanger = incidents.some((report) => report.severity === "dangerous" || report.emergency === "Yes");
    const state = !incidents.length ? "safe" : hasDanger ? "danger" : "warning";
    const title = state === "safe" ? "Safe Route" : state === "warning" ? "Warning Alerts" : "Crisis on Route";
    const message = state === "safe"
      ? "No active incidents matched your route. Continue to monitor alerts while traveling."
      : `${incidents.length} incident${incidents.length > 1 ? "s" : ""} matched this route. Review details before moving.`;
    const icon = state === "safe" ? "icon-shield" : "icon-report";
    const alternate = state === "safe"
      ? "Suggested path: continue via the primary route and keep CrisisNet alerts open."
      : `Alternate route suggestion: use the Civic Center connector and avoid ${AppUtils.escapeHTML(incidents[0].location)} if possible.`;

    this.results.innerHTML = `
      <div class="route-card ${state}">
        <div class="route-status">
          <span class="route-status-icon"><svg class="icon"><use href="#${icon}"></use></svg></span>
          <div>
            <h3>${title}</h3>
            <p>${message}</p>
          </div>
        </div>
        <div class="route-timeline">
          <div class="timeline-point">
            <div></div>
            <div><strong>Start</strong><span>${AppUtils.escapeHTML(start)}</span></div>
          </div>
          ${incidents.map((report) => `
            <div class="timeline-point">
              <div></div>
              <div>
                <strong>${AppUtils.escapeHTML(report.type)} near ${AppUtils.escapeHTML(report.location)}</strong>
                <span>${AppUtils.escapeHTML(report.description)}</span>
              </div>
            </div>
          `).join("")}
          <div class="timeline-point">
            <div></div>
            <div><strong>Destination</strong><span>${AppUtils.escapeHTML(destination)}</span></div>
          </div>
        </div>
        <p><strong>${alternate}</strong></p>
        <ul class="safety-tips">
          ${this.getSafetyTips(state).map((tip) => `<li>${tip}</li>`).join("")}
        </ul>
      </div>
    `;

    if (state === "safe") {
      this.notificationSystem.notify({
        title: "Route looks safe",
        message: "No matching incident was found for this route.",
        type: "success"
      });
    } else {
      this.notificationSystem.notify({
        title: "Route warning detected",
        message: "CrisisNet found incident activity on your route.",
        type: hasDanger ? "danger" : "warning"
      });
    }
  }

  getSafetyTips(state) {
    if (state === "safe") {
      return [
        "Keep your phone charged and route alerts visible.",
        "Share your route with a trusted contact.",
        "Watch for changing traffic or weather updates."
      ];
    }

    return [
      "Avoid stopping near the affected area unless directed by responders.",
      "Use alternate roads and follow official traffic guidance.",
      "Call emergency services if you are directly affected."
    ];
  }
}

class AppController {
  constructor() {
    this.store = new IncidentStore();
    this.notifications = new NotificationSystem(document.querySelector("#toastStack"));
    this.dashboard = new Dashboard(this.store);
    this.routeChecker = new RouteChecker(this.store, this.notifications);
    this.form = document.querySelector("#incidentForm");
    this.successModal = document.querySelector("#successModal");
  }

  init() {
    this.applySavedTheme();
    this.bindIncidentForm();
    this.bindNavigation();
    this.bindThemeToggle();
    this.bindModal();
    this.setupScrollReveal();
    this.setupLiveHeroSignal();
    this.setDefaultDateTime();
    this.dashboard.render();
    this.hideLoadingScreen();
  }

  bindIncidentForm() {
    this.form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (!this.validateForm()) {
        this.notifications.notify({
          title: "Check the report form",
          message: "Some required details need attention before submission.",
          type: "warning"
        });
        return;
      }

      try {
        const formData = new FormData(this.form);
        const image = await this.readImageFile(document.querySelector("#incidentImage").files[0]);
        const report = new IncidentReport({
          name: formData.get("name"),
          type: formData.get("type"),
          location: formData.get("location"),
          severity: formData.get("severity"),
          description: formData.get("description"),
          image,
          time: formData.get("time"),
          emergency: formData.get("emergency")
        });

        this.store.addReport(report);
        this.form.reset();
        this.setDefaultDateTime();
        this.dashboard.render();
        this.showSuccessModal();
        this.notifications.notify({
          title: "New incident reported",
          message: `${report.type} added near ${report.location}.`,
          type: report.severity === "dangerous" ? "danger" : "success"
        });
      } catch (error) {
        this.notifications.notify({
          title: "Could not save report",
          message: error.message || "Try a smaller image or submit without a photo.",
          type: "danger"
        });
      }
    });

    this.form.addEventListener("input", (event) => {
      const wrapper = event.target.closest("label");
      if (wrapper) this.clearFieldError(wrapper);
    });

    this.form.querySelectorAll("input[name='emergency']").forEach((input) => {
      input.addEventListener("change", () => this.clearFieldError(this.form.querySelector(".radio-group")));
    });
  }

  validateForm() {
    let isValid = true;
    const rules = [
      { selector: "#reporterName", message: "Enter at least 2 characters.", test: (value) => value.trim().length >= 2 },
      { selector: "#incidentType", message: "Choose an incident type.", test: (value) => Boolean(value) },
      { selector: "#incidentLocation", message: "Enter a clear location.", test: (value) => value.trim().length >= 3 },
      { selector: "#severityLevel", message: "Choose a severity level.", test: (value) => Boolean(value) },
      { selector: "#incidentDescription", message: "Add at least 10 characters.", test: (value) => value.trim().length >= 10 },
      { selector: "#incidentTime", message: "Select date and time.", test: (value) => Boolean(value) }
    ];

    rules.forEach((rule) => {
      const field = document.querySelector(rule.selector);
      const wrapper = field.closest("label");
      if (!rule.test(field.value)) {
        this.setFieldError(wrapper, rule.message);
        isValid = false;
      } else {
        this.clearFieldError(wrapper);
      }
    });

    const radioGroup = this.form.querySelector(".radio-group");
    const emergencySelected = Boolean(this.form.querySelector("input[name='emergency']:checked"));
    if (!emergencySelected) {
      this.setFieldError(radioGroup, "Select yes or no.");
      isValid = false;
    } else {
      this.clearFieldError(radioGroup);
    }

    return isValid;
  }

  setFieldError(wrapper, message) {
    wrapper.classList.add("has-error");
    const error = wrapper.querySelector(".field-error");
    if (error) error.textContent = message;
  }

  clearFieldError(wrapper) {
    wrapper.classList.remove("has-error");
    const error = wrapper.querySelector(".field-error");
    if (error) error.textContent = "";
  }

  readImageFile(file) {
    return new Promise((resolve, reject) => {
      if (!file) {
        resolve("");
        return;
      }

      const maxSize = 950 * 1024;
      if (file.size > maxSize) {
        reject(new Error("Image is larger than 950 KB. Use a smaller file for offline storage."));
        return;
      }

      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error("Image could not be read."));
      reader.readAsDataURL(file);
    });
  }

  setDefaultDateTime() {
    document.querySelector("#incidentTime").value = AppUtils.toDateTimeLocal(new Date());
  }

  bindNavigation() {
    const navToggle = document.querySelector("#navToggle");
    const navLinks = document.querySelector("#navLinks");
    const links = Array.from(navLinks.querySelectorAll("a"));
    const sections = links
      .map((link) => document.querySelector(link.getAttribute("href")))
      .filter(Boolean);

    navToggle.addEventListener("click", () => {
      const isOpen = navLinks.classList.toggle("is-open");
      navToggle.setAttribute("aria-expanded", String(isOpen));
    });

    links.forEach((link) => {
      link.addEventListener("click", () => {
        navLinks.classList.remove("is-open");
        navToggle.setAttribute("aria-expanded", "false");
      });
    });

    const activateNav = () => {
      const currentSection = sections.find((section) => {
        const box = section.getBoundingClientRect();
        return box.top <= 160 && box.bottom >= 160;
      });
      links.forEach((link) => {
        link.classList.toggle("is-active", currentSection && link.getAttribute("href") === `#${currentSection.id}`);
      });
    };

    document.addEventListener("scroll", activateNav, { passive: true });
    activateNav();
  }

  bindThemeToggle() {
    document.querySelector("#themeToggle").addEventListener("click", () => {
      document.body.classList.toggle("light-theme");
      localStorage.setItem("crisisnetTheme", document.body.classList.contains("light-theme") ? "light" : "dark");
      this.dashboard.render();
    });
  }

  applySavedTheme() {
    if (localStorage.getItem("crisisnetTheme") === "light") {
      document.body.classList.add("light-theme");
    }
  }

  bindModal() {
    document.querySelectorAll("[data-close-modal]").forEach((button) => {
      button.addEventListener("click", () => this.hideSuccessModal());
    });
    this.successModal.addEventListener("click", (event) => {
      if (event.target === this.successModal) this.hideSuccessModal();
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") this.hideSuccessModal();
    });
  }

  showSuccessModal() {
    this.successModal.classList.add("is-visible");
    this.successModal.setAttribute("aria-hidden", "false");
    document.body.classList.add("lock-scroll");
  }

  hideSuccessModal() {
    this.successModal.classList.remove("is-visible");
    this.successModal.setAttribute("aria-hidden", "true");
    document.body.classList.remove("lock-scroll");
  }

  setupScrollReveal() {
    const revealItems = document.querySelectorAll(".reveal");
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.14 });

    revealItems.forEach((item) => observer.observe(item));
  }

  setupLiveHeroSignal() {
    const load = document.querySelector("#heroNetworkLoad");
    window.setInterval(() => {
      const value = Math.floor(76 + Math.random() * 18);
      load.textContent = `${value}%`;
      const meter = load.closest(".hero-signal-board").querySelector(".signal-meter span");
      meter.style.width = `${value}%`;
    }, 5000);
  }

  hideLoadingScreen() {
    window.setTimeout(() => {
      document.querySelector("#loadingScreen").classList.add("is-hidden");
      this.notifications.notify({
        title: "CrisisNet online",
        message: "Sample incident data loaded and dashboard is ready.",
        type: "success"
      });
    }, 850);
  }
}

class AppUtils {
  static escapeHTML(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  static toDateTimeLocal(date) {
    const pad = (value) => String(value).padStart(2, "0");
    return [
      date.getFullYear(),
      pad(date.getMonth() + 1),
      pad(date.getDate())
    ].join("-") + `T${pad(date.getHours())}:${pad(date.getMinutes())}`;
  }

  static dateTimeHoursAgo(hours) {
    const date = new Date();
    date.setHours(date.getHours() - hours);
    return AppUtils.toDateTimeLocal(date);
  }

  static formatDate(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "Time unknown";
    return new Intl.DateTimeFormat("en", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    }).format(date);
  }

  static relativeTime(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "recently";
    const diff = Date.now() - date.getTime();
    const minutes = Math.max(1, Math.round(diff / 60000));
    if (minutes < 60) return `${minutes} min ago`;
    const hours = Math.round(minutes / 60);
    if (hours < 24) return `${hours} hr ago`;
    return `${Math.round(hours / 24)} day ago`;
  }
}

document.addEventListener("DOMContentLoaded", () => {
  const app = new AppController();
  app.init();
});
