const loginPanel = document.getElementById("loginPanel");
const workspacePanel = document.getElementById("workspacePanel");
const loginForm = document.getElementById("loginForm");
const loginButton = document.getElementById("loginButton");
const loginMessage = document.getElementById("loginMessage");
const sessionInfo = document.getElementById("sessionInfo");
const userRoleBadge = document.getElementById("userRoleBadge");

const tabButtons = document.querySelectorAll(".tab-button");
const tabContents = document.querySelectorAll(".tab-content");

const hubFilterForm = document.getElementById("hubFilterForm");
const hubSearchInput = document.getElementById("hubSearchInput");
const hubDistrictInput = document.getElementById("hubDistrictInput");
const hubStatusSelect = document.getElementById("hubStatusSelect");
const hubMessage = document.getElementById("hubMessage");
const hubPolicyList = document.getElementById("hubPolicyList");
const policyReader = document.getElementById("policyReader");

const workspaceRoleNote = document.getElementById("workspaceRoleNote");
const policyForm = document.getElementById("policyForm");
const deleteConfirmBox = document.getElementById("deleteConfirmBox");
const deletePolicyForm = document.getElementById("deletePolicyForm");
const workspaceMessage = document.getElementById("workspaceMessage");
const policyList = document.getElementById("policyList");
const searchInput = document.getElementById("searchInput");

const SIMULATOR_DEFAULTS = {
  digitization: 60,
  mediation: 45,
  transparency: 55,
  integration: 40,
  outreach: 50
};

const simulatorSliders = {
  digitization: document.getElementById("sliderDigitization"),
  mediation: document.getElementById("sliderMediation"),
  transparency: document.getElementById("sliderTransparency"),
  integration: document.getElementById("sliderIntegration"),
  outreach: document.getElementById("sliderOutreach")
};

let activeReaderId = null;

// Event bindings
loginForm.addEventListener("submit", login);
document.getElementById("logoutButton").addEventListener("click", () => logout());

tabButtons.forEach(button => {
  button.addEventListener("click", () => switchTab(button.dataset.tab));
});

hubFilterForm.addEventListener("submit", event => {
  event.preventDefault();
  loadKnowledgeHub();
});
document.getElementById("hubResetButton").addEventListener("click", resetKnowledgeHub);
document.getElementById("closeReaderButton").addEventListener("click", closePolicyReader);
hubPolicyList.addEventListener("click", event => {
  const button = event.target.closest("[data-read-id]");
  if (button) readPolicy(button.dataset.readId);
});

policyForm.addEventListener("submit", savePolicy);
document.getElementById("clearButton").addEventListener("click", clearForm);
deletePolicyForm.addEventListener("submit", confirmDeletePolicy);
document.getElementById("cancelDeleteButton").addEventListener("click", cancelDelete);
document.getElementById("refreshButton").addEventListener("click", loadPolicies);
document.getElementById("searchButton").addEventListener("click", loadPolicies);
searchInput.addEventListener("keydown", event => {
  if (event.key === "Enter") {
    event.preventDefault();
    loadPolicies();
  }
});
policyList.addEventListener("click", event => {
  const editBtn = event.target.closest("[data-edit-id]");
  if (editBtn) editPolicy(editBtn.dataset.editId);
  const deleteBtn = event.target.closest("[data-delete-id]");
  if (deleteBtn) deletePolicy(deleteBtn.dataset.deleteId);
});

Object.values(simulatorSliders).forEach(slider => {
  slider.addEventListener("input", updateSimulator);
});
document.getElementById("resetSimulatorButton").addEventListener("click", resetSimulator);

// Shared helpers
function escapeHtml(value) {
  return String(value || "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[char]));
}

function setMessage(element, text, isError = false) {
  element.textContent = text;
  element.classList.toggle("error", Boolean(text && isError));
  element.classList.toggle("success", Boolean(text && !isError));
}

function statusClass(status) {
  if (status === "Published") return "status-published";
  if (status === "Under Review") return "status-review";
  return "status-draft";
}

function handleApiError(error, messageElement) {
  if (error.status === 401) {
    logout("Session expired or invalid. Please sign in again.");
    return;
  }
  setMessage(messageElement, error.message, true);
}

async function fetchPolicies(filters = {}) {
  const params = new URLSearchParams();
  if (filters.search) params.set("search", filters.search);
  if (filters.district) params.set("district", filters.district);
  if (filters.status) params.set("status", filters.status);
  const query = params.toString();
  return apiRequest(`/policies${query ? `?${query}` : ""}`);
}

// Login and session management
async function login(event) {
  event.preventDefault();
  setMessage(loginMessage, "Signing in...");
  loginButton.disabled = true;

  try {
    const result = await apiRequest("/auth/login", {
      method: "POST",
      body: JSON.stringify({
        email: document.getElementById("email").value.trim(),
        password: document.getElementById("password").value
      })
    });
    saveToken(result.token);
    saveUser(result.user);
    setMessage(loginMessage, "");
    document.getElementById("password").value = "";
    showWorkspace();
    switchTab("knowledgeHubSection");
    updateSimulator();
    await Promise.all([loadKnowledgeHub(), loadPolicies()]);
  } catch (error) {
    setMessage(loginMessage, error.message, true);
  } finally {
    loginButton.disabled = false;
  }
}

function showWorkspace() {
  loginPanel.classList.add("hidden");
  workspacePanel.classList.remove("hidden");
  const user = getUser();
  if (user) {
    sessionInfo.textContent = `Signed in as ${user.name || user.email} (${user.email})`;
    userRoleBadge.textContent = user.role || "user";
    userRoleBadge.classList.remove("hidden");
  } else {
    sessionInfo.textContent = "Signed in to the platform.";
    userRoleBadge.classList.add("hidden");
  }
  applyRolePermissions();
}

function applyRolePermissions() {
  const role = getUser()?.role || "admin";
  const canEdit = role === "admin" || role === "researcher";
  const canDelete = role === "admin";

  policyForm.querySelectorAll("input, select, textarea, button").forEach(el => {
    el.disabled = !canEdit;
  });

  if (!canEdit) {
    setMessage(workspaceRoleNote, "Viewer role: read and search policies in Knowledge Hub. Creating, updating, or deleting requires researcher or admin access.");
    workspaceRoleNote.classList.remove("hidden");
  } else if (!canDelete) {
    setMessage(workspaceRoleNote, "Researcher role: you can create and update policies. Deleting records requires admin access.");
    workspaceRoleNote.classList.remove("hidden");
  } else {
    workspaceRoleNote.classList.add("hidden");
    setMessage(workspaceRoleNote, "");
  }
}

function logout(reason = "") {
  clearToken();
  workspacePanel.classList.add("hidden");
  loginPanel.classList.remove("hidden");
  hubPolicyList.innerHTML = "";
  policyList.innerHTML = "";
  setMessage(hubMessage, "");
  setMessage(workspaceMessage, "");
  closePolicyReader();
  cancelDelete();
  clearForm();
  if (reason) {
    setMessage(loginMessage, reason, true);
  } else {
    setMessage(loginMessage, "");
  }
}

function switchTab(targetId) {
  tabButtons.forEach(button => {
    const isActive = button.dataset.tab === targetId;
    button.classList.toggle("active", isActive);
    button.setAttribute("aria-selected", String(isActive));
  });
  tabContents.forEach(section => {
    section.classList.toggle("hidden", section.id !== targetId);
  });
}

// Knowledge Hub (Read and Search)
async function loadKnowledgeHub() {
  try {
    const policies = await fetchPolicies({
      search: hubSearchInput.value.trim(),
      district: hubDistrictInput.value.trim(),
      status: hubStatusSelect.value
    });
    hubPolicyList.innerHTML = policies.length
      ? policies.map(renderHubPolicy).join("")
      : "<p class=\"muted\">No matching policies found.</p>";
    setMessage(hubMessage, `${policies.length} policy record(s) found.`);
  } catch (error) {
    handleApiError(error, hubMessage);
  }
}

function renderHubPolicy(policy) {
  return `
    <article class="policy-card">
      <div class="policy-card-header">
        <h4>${escapeHtml(policy.title)}</h4>
        <span class="status-badge ${statusClass(policy.status)}">${escapeHtml(policy.status)}</span>
      </div>
      <p class="policy-meta">${escapeHtml(policy.district)}, ${escapeHtml(policy.state)} · ${escapeHtml(policy.category)}</p>
      <p>${escapeHtml(policy.description)}</p>
      <div class="card-actions">
        <button type="button" class="button-secondary" data-read-id="${escapeHtml(policy._id)}">Read full record</button>
      </div>
    </article>`;
}

async function readPolicy(id) {
  try {
    const policy = await apiRequest(`/policies/${id}`);
    activeReaderId = policy._id;
    document.getElementById("readerTitle").textContent = policy.title || "";
    const statusBadge = document.getElementById("readerStatus");
    statusBadge.textContent = policy.status || "Draft";
    statusBadge.className = `status-badge ${statusClass(policy.status)}`;
    document.getElementById("readerState").textContent = policy.state || "-";
    document.getElementById("readerDistrict").textContent = policy.district || "-";
    document.getElementById("readerCategory").textContent = policy.category || "Land Governance";
    document.getElementById("readerUpdated").textContent = policy.updatedAt
      ? new Date(policy.updatedAt).toLocaleString()
      : "-";
    document.getElementById("readerDescription").textContent = policy.description || "";
    policyReader.classList.remove("hidden");
    policyReader.scrollIntoView({ behavior: "smooth", block: "nearest" });
  } catch (error) {
    handleApiError(error, hubMessage);
  }
}

function closePolicyReader() {
  activeReaderId = null;
  policyReader.classList.add("hidden");
}

function resetKnowledgeHub() {
  hubFilterForm.reset();
  closePolicyReader();
  loadKnowledgeHub();
}

// Workspace (Create, Update, Delete forms)
async function loadPolicies({ preserveMessage = false } = {}) {
  try {
    const policies = await fetchPolicies({ search: searchInput.value.trim() });
    policyList.innerHTML = policies.length
      ? policies.map(renderPolicy).join("")
      : "<p class=\"muted\">No policy records found.</p>";
    if (!preserveMessage) {
      setMessage(workspaceMessage, `${policies.length} record(s) loaded.`);
    }
  } catch (error) {
    handleApiError(error, workspaceMessage);
  }
}

function renderPolicy(policy) {
  const role = getUser()?.role || "admin";
  const canEdit = role === "admin" || role === "researcher";
  const canDelete = role === "admin";

  return `
    <article class="policy-card">
      <div class="policy-card-header">
        <h4>${escapeHtml(policy.title)}</h4>
        <span class="status-badge ${statusClass(policy.status)}">${escapeHtml(policy.status)}</span>
      </div>
      <p class="policy-meta">${escapeHtml(policy.district)}, ${escapeHtml(policy.state)} · ${escapeHtml(policy.category)}</p>
      <p>${escapeHtml(policy.description)}</p>
      <div class="card-actions">
        <button type="button" class="button-secondary" data-edit-id="${escapeHtml(policy._id)}" ${canEdit ? "" : "disabled"}>Edit</button>
        <button type="button" class="button-danger" data-delete-id="${escapeHtml(policy._id)}" ${canDelete ? "" : "disabled"}>Delete</button>
      </div>
    </article>`;
}

async function editPolicy(id) {
  try {
    const policy = await apiRequest(`/policies/${id}`);
    document.getElementById("policyId").value = policy._id;
    ["title", "state", "district", "category", "status", "description"].forEach(key => {
      document.getElementById(key).value = policy[key] || "";
    });
    document.getElementById("formHeading").textContent = "Update policy";
    document.getElementById("saveButton").textContent = "Save changes";
    document.getElementById("clearButton").textContent = "Cancel edit";
    cancelDelete();
    policyForm.scrollIntoView({ behavior: "smooth", block: "nearest" });
  } catch (error) {
    handleApiError(error, workspaceMessage);
  }
}

async function savePolicy(event) {
  event.preventDefault();
  const id = document.getElementById("policyId").value;
  const payload = Object.fromEntries(
    ["title", "state", "district", "category", "status", "description"]
      .map(key => [key, document.getElementById(key).value.trim()])
  );

  if (!payload.title || !payload.state || !payload.district || !payload.description) {
    setMessage(workspaceMessage, "Title, state, district, and description are required.", true);
    return;
  }
  if (!payload.category) payload.category = "Land Governance";

  try {
    await apiRequest(id ? `/policies/${id}` : "/policies", {
      method: id ? "PUT" : "POST",
      body: JSON.stringify(payload)
    });
    setMessage(workspaceMessage, id ? "Policy updated." : "Policy created.");
    clearForm();
    await Promise.all([loadPolicies({ preserveMessage: true }), loadKnowledgeHub()]);
    if (id && activeReaderId === id) await readPolicy(id);
  } catch (error) {
    handleApiError(error, workspaceMessage);
  }
}

async function deletePolicy(id) {
  try {
    const policy = await apiRequest(`/policies/${id}`);
    document.getElementById("deletePolicyId").value = policy._id;
    document.getElementById("deletePolicyTitle").textContent = policy.title;
    document.getElementById("deletePolicyMeta").textContent = `${policy.district}, ${policy.state} · ${policy.status}`;
    deleteConfirmBox.classList.remove("hidden");
    deleteConfirmBox.scrollIntoView({ behavior: "smooth", block: "nearest" });
  } catch (error) {
    handleApiError(error, workspaceMessage);
  }
}

async function confirmDeletePolicy(event) {
  event.preventDefault();
  const id = document.getElementById("deletePolicyId").value;
  if (!id) return;

  try {
    await apiRequest(`/policies/${id}`, { method: "DELETE" });
    if (document.getElementById("policyId").value === id) clearForm();
    if (activeReaderId === id) closePolicyReader();
    cancelDelete();
    setMessage(workspaceMessage, "Policy deleted.");
    await Promise.all([loadPolicies({ preserveMessage: true }), loadKnowledgeHub()]);
  } catch (error) {
    handleApiError(error, workspaceMessage);
  }
}

function cancelDelete() {
  document.getElementById("deletePolicyId").value = "";
  document.getElementById("deletePolicyTitle").textContent = "";
  document.getElementById("deletePolicyMeta").textContent = "";
  deleteConfirmBox.classList.add("hidden");
}

function clearForm() {
  policyForm.reset();
  document.getElementById("policyId").value = "";
  document.getElementById("formHeading").textContent = "Create policy";
  document.getElementById("saveButton").textContent = "Create policy";
  document.getElementById("clearButton").textContent = "Clear form";
}

// Policy Simulator (JavaScript sliders calculating policy outcomes)
function calculatePolicyOutcomes(inputs) {
  const { digitization, mediation, transparency, integration, outreach } = inputs;

  const tenureSecurity = Math.round(
    digitization * 0.40 + outreach * 0.25 + integration * 0.20 + mediation * 0.15
  );
  const turnaroundDays = Math.max(
    7,
    Math.min(90, Math.round(90 - (digitization * 0.36 + integration * 0.28 + transparency * 0.19)))
  );
  const turnaroundScore = Math.round(((90 - turnaroundDays) / 83) * 100);
  const disputeReduction = Math.round(
    (mediation * 0.40 + digitization * 0.25 + outreach * 0.25 + transparency * 0.10) * 0.65
  );
  const serviceAccess = Math.round(
    transparency * 0.40 + outreach * 0.30 + digitization * 0.20 + integration * 0.10
  );
  const overallScore = Math.round(
    tenureSecurity * 0.30 + turnaroundScore * 0.25 + (disputeReduction / 65) * 100 * 0.25 + serviceAccess * 0.20
  );

  let impactBand = "Early Stage";
  let bandClass = "status-draft";
  if (overallScore >= 75) {
    impactBand = "High Impact";
    bandClass = "status-published";
  } else if (overallScore >= 50) {
    impactBand = "Moderate Impact";
    bandClass = "status-review";
  }

  return {
    tenureSecurity,
    turnaroundDays,
    turnaroundScore,
    disputeReduction,
    serviceAccess,
    overallScore,
    impactBand,
    bandClass
  };
}

function updateSimulator() {
  const inputs = {
    digitization: Number(simulatorSliders.digitization.value),
    mediation: Number(simulatorSliders.mediation.value),
    transparency: Number(simulatorSliders.transparency.value),
    integration: Number(simulatorSliders.integration.value),
    outreach: Number(simulatorSliders.outreach.value)
  };

  document.getElementById("valDigitization").textContent = `${inputs.digitization}%`;
  document.getElementById("valMediation").textContent = `${inputs.mediation}%`;
  document.getElementById("valTransparency").textContent = `${inputs.transparency}%`;
  document.getElementById("valIntegration").textContent = `${inputs.integration}%`;
  document.getElementById("valOutreach").textContent = `${inputs.outreach}%`;

  const outcomes = calculatePolicyOutcomes(inputs);

  document.getElementById("outcomeTenure").textContent = `${outcomes.tenureSecurity} / 100`;
  document.getElementById("barTenure").style.width = `${outcomes.tenureSecurity}%`;

  document.getElementById("outcomeTurnaround").textContent = `${outcomes.turnaroundDays} days`;
  document.getElementById("barTurnaround").style.width = `${outcomes.turnaroundScore}%`;

  document.getElementById("outcomeDispute").textContent = `${outcomes.disputeReduction}%`;
  document.getElementById("barDispute").style.width = `${Math.round((outcomes.disputeReduction / 65) * 100)}%`;

  document.getElementById("outcomeAccess").textContent = `${outcomes.serviceAccess} / 100`;
  document.getElementById("barAccess").style.width = `${outcomes.serviceAccess}%`;

  document.getElementById("outcomeOverall").textContent = `${outcomes.overallScore} / 100`;
  const bandEl = document.getElementById("outcomeImpactBand");
  bandEl.textContent = outcomes.impactBand;
  bandEl.className = `status-badge ${outcomes.bandClass}`;

  const leverLabels = {
    digitization: "Land Record Digitization",
    mediation: "Dispute Mediation Capacity",
    transparency: "Public Portal Transparency",
    integration: "Inter-Departmental Integration",
    outreach: "Field Survey & Outreach"
  };
  const entries = Object.entries(inputs).sort((a, b) => a[1] - b[1]);
  const weakest = leverLabels[entries[0][0]];
  const strongest = leverLabels[entries[entries.length - 1][0]];

  document.getElementById("simulatorSummaryText").textContent =
    `Strongest driver: ${strongest} (${entries[entries.length - 1][1]}%). ` +
    `Greatest opportunity for additional reform: ${weakest} (${entries[0][1]}%).`;
}

function resetSimulator() {
  Object.entries(SIMULATOR_DEFAULTS).forEach(([key, value]) => {
    simulatorSliders[key].value = String(value);
  });
  updateSimulator();
}

// Restore authenticated state when a token already exists in localStorage.
if (getToken()) {
  showWorkspace();
  switchTab("knowledgeHubSection");
  updateSimulator();
  loadKnowledgeHub();
  loadPolicies();
} else {
  updateSimulator();
}
