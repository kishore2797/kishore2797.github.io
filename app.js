import { getLayerMetadata, initArchitectureScene } from "./scene3d.js";

let allProjects = [];
let activeFilter = "all";
let exploded = false;

function renderLayerReadout(meta) {
  const codeEl = document.getElementById("readout-code");
  const titleEl = document.getElementById("readout-title");
  const summaryEl = document.getElementById("readout-summary");
  const tagsEl = document.getElementById("readout-tags");
  if (!codeEl || !titleEl || !summaryEl || !tagsEl) return;

  codeEl.textContent = meta.code;
  titleEl.textContent = meta.title;
  summaryEl.textContent = meta.summary;
  tagsEl.innerHTML = "";
  for (const t of meta.tags || []) {
    const span = document.createElement("span");
    span.className = "tag";
    span.textContent = t;
    tagsEl.appendChild(span);
  }
}

function boot3DStage() {
  const telemetryEl = document.getElementById("telemetry-readout");
  const explodeBtn = document.getElementById("toggle-explode-btn");
  const resetBtn = document.getElementById("reset-cam-btn");

  renderLayerReadout(getLayerMetadata("all"));

  const scene = initArchitectureScene("arch-canvas", {
    onTelemetry({ yaw, pitch }) {
      if (telemetryEl) {
        telemetryEl.textContent = `YAW ${String(yaw).padStart(3, "0")}° · PITCH ${pitch}°`;
      }
    },
    onLayerSelect(meta) {
      renderLayerReadout(meta);
    }
  });

  if (!scene) return;

  document.querySelectorAll(".layer-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".layer-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      const val = btn.dataset.layer;
      if (val === "all") {
        scene.setLayer(null);
        renderLayerReadout(getLayerMetadata("all"));
      } else {
        exploded = true;
        if (explodeBtn) explodeBtn.classList.add("active");
        scene.setLayer(Number(val));
      }
    });
  });

  if (explodeBtn) {
    explodeBtn.addEventListener("click", () => {
      exploded = !exploded;
      explodeBtn.classList.toggle("active", exploded);
      explodeBtn.textContent = exploded ? "Collapse Stack" : "Explode Stack";
      scene.setExploded(exploded);
    });
  }

  if (resetBtn) {
    resetBtn.addEventListener("click", () => {
      exploded = false;
      if (explodeBtn) {
        explodeBtn.classList.remove("active");
        explodeBtn.textContent = "Explode Stack";
      }
      document.querySelectorAll(".layer-btn").forEach((b) => b.classList.remove("active"));
      document.querySelector('.layer-btn[data-layer="all"]')?.classList.add("active");
      scene.resetCamera();
    });
  }
}

async function loadProjects() {
  const grid = document.getElementById("projects-grid");
  try {
    const res = await fetch("./projects.json", { cache: "no-store" });
    allProjects = await res.json();
    renderProjects();
  } catch (err) {
    grid.innerHTML = `<div class="project-card"><p>Unable to load projects.json (${err.message})</p></div>`;
  }
}

async function loadOssRepos() {
  const container = document.getElementById("oss-rd-grid");
  if (!container) return;
  try {
    const res = await fetch("./oss-repos.json", { cache: "no-store" });
    const groups = await res.json();
    renderOssRepos(container, groups);
  } catch (err) {
    container.innerHTML = `<div class="oss-group"><p>Unable to load oss-repos.json (${err.message})</p></div>`;
  }
}

function renderOssRepos(container, groups) {
  container.innerHTML = "";
  for (const group of groups) {
    const section = document.createElement("section");
    section.className = "oss-group";

    const header = document.createElement("div");
    header.className = "oss-group-head";
    const title = document.createElement("h3");
    title.textContent = group.group;
    const count = document.createElement("span");
    count.className = "mono oss-group-count";
    count.textContent = `${group.repos.length} REPOS`;
    header.append(title, count);

    const list = document.createElement("div");
    list.className = "oss-repo-grid";

    for (const repo of group.repos) {
      const link = document.createElement("a");
      link.className = "oss-repo-card";
      link.href = repo.repoUrl;
      link.target = "_blank";
      link.rel = "noopener noreferrer";

      const top = document.createElement("div");
      top.className = "oss-repo-top";
      const name = document.createElement("span");
      name.className = "mono oss-repo-name";
      name.textContent = repo.name;
      const arrow = document.createElement("span");
      arrow.className = "mono oss-repo-arrow";
      arrow.textContent = "GitHub ↗";
      top.append(name, arrow);

      const desc = document.createElement("p");
      desc.textContent = repo.description;

      link.append(top, desc);
      list.appendChild(link);
    }

    section.append(header, list);
    container.appendChild(section);
  }
}

function attachCardTilt(card) {
  const reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reducedMotion) return;

  card.addEventListener("pointermove", (e) => {
    const rect = card.getBoundingClientRect();
    const rx = ((e.clientY - rect.top) / rect.height - 0.5) * -5;
    const ry = ((e.clientX - rect.left) / rect.width - 0.5) * 6;
    card.style.transform = `perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateY(-2px)`;
  });
  card.addEventListener("pointerleave", () => {
    card.style.transform = "";
  });
}

function renderProjects() {
  const grid = document.getElementById("projects-grid");
  const filtered = activeFilter === "all"
    ? allProjects
    : allProjects.filter((p) => p.category === activeFilter);

  grid.innerHTML = "";
  for (const proj of filtered) {
    const card = document.createElement("article");
    card.className = "project-card";
    card.tabIndex = 0;

    const top = document.createElement("div");
    const metaRow = document.createElement("div");
    metaRow.className = "card-meta-row mono";
    const cat = document.createElement("span");
    cat.className = "card-cat";
    cat.textContent = (proj.categoryLabel || proj.category || "SYSTEM").toUpperCase();
    const yr = document.createElement("span");
    yr.textContent = proj.year || "2026";
    metaRow.append(cat, yr);

    const title = document.createElement("h3");
    title.textContent = proj.title;

    const desc = document.createElement("p");
    desc.textContent = proj.tagline;

    const outcome = document.createElement("div");
    outcome.className = "outcome-line";
    outcome.textContent = `↗ ${proj.outcome}`;

    const tags = document.createElement("div");
    tags.className = "tag-row";
    for (const s of proj.stack || []) {
      const span = document.createElement("span");
      span.className = "tag";
      span.textContent = s;
      tags.appendChild(span);
    }

    top.append(metaRow, title, desc, outcome, tags);

    const link = document.createElement("div");
    link.className = "card-cta";
    link.textContent = "Read Architecture Dossier →";

    card.append(top, link);
    attachCardTilt(card);
    card.addEventListener("click", () => openModal(proj));
    card.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openModal(proj);
      }
    });
    grid.appendChild(card);
  }
}

function openModal(proj) {
  document.getElementById("modal-category").textContent = (proj.categoryLabel || proj.category || "SYSTEM").toUpperCase();
  document.getElementById("modal-year").textContent = proj.year || "2026";
  document.getElementById("modal-title").textContent = proj.title;
  document.getElementById("modal-outcome").textContent = `Impact: ${proj.outcome}`;
  document.getElementById("modal-problem").textContent = proj.problem;
  document.getElementById("modal-solution").textContent = proj.solution;

  const archWrap = document.getElementById("modal-arch-wrap");
  const archList = document.getElementById("modal-arch-list");
  archList.innerHTML = "";
  if (Array.isArray(proj.architecture) && proj.architecture.length > 0) {
    archWrap.hidden = false;
    for (const item of proj.architecture) {
      const li = document.createElement("li");
      li.textContent = item;
      archList.appendChild(li);
    }
  } else {
    archWrap.hidden = true;
  }

  const stackEl = document.getElementById("modal-stack");
  stackEl.innerHTML = "";
  for (const s of proj.stack || []) {
    const span = document.createElement("span");
    span.className = "tag";
    span.textContent = s;
    stackEl.appendChild(span);
  }

  const repoBtn = document.getElementById("modal-repo");
  repoBtn.href = proj.repoUrl || "https://github.com/kishore2797";
  repoBtn.textContent = `${proj.demoLabel || "Inspect Repository"} ↗`;

  document.getElementById("project-modal").hidden = false;
}

function closeModal() {
  document.getElementById("project-modal").hidden = true;
}

document.querySelectorAll(".filter-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".filter-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    activeFilter = btn.dataset.filter;
    renderProjects();
  });
});

document.querySelectorAll("[data-close-modal]").forEach((el) => {
  el.addEventListener("click", closeModal);
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeModal();
});

const copyBtn = document.getElementById("copy-email-btn");
if (copyBtn) {
  copyBtn.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText("kishorek1127@gmail.com");
      copyBtn.textContent = "Copied: kishorek1127@gmail.com ✓";
      setTimeout(() => {
        copyBtn.textContent = "Copy Email";
      }, 2200);
    } catch {
      window.location.href = "mailto:kishorek1127@gmail.com";
    }
  });
}

document.getElementById("year").textContent = new Date().getFullYear();
boot3DStage();
loadProjects();
loadOssRepos();
