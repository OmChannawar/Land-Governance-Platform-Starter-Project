const loginPanel = document.getElementById("loginPanel");
const workspacePanel = document.getElementById("workspacePanel");
const loginMessage = document.getElementById("loginMessage");
const workspaceMessage = document.getElementById("workspaceMessage");
const policyList = document.getElementById("policyList");

document.getElementById("loginForm").addEventListener("submit", login);
document.getElementById("logoutButton").addEventListener("click", logout);
document.getElementById("policyForm").addEventListener("submit", savePolicy);
document.getElementById("clearButton").addEventListener("click", clearForm);
document.getElementById("refreshButton").addEventListener("click", loadPolicies);
document.getElementById("searchButton").addEventListener("click", loadPolicies);

// Authenticate and store the JWT for subsequent API calls.
async function login(event) {
  event.preventDefault();
  loginMessage.textContent = "Signing in...";
  try {
    const result = await apiRequest("/auth/login", {
      method: "POST",
      body: JSON.stringify({
        email: document.getElementById("email").value,
        password: document.getElementById("password").value
      })
    });
    saveToken(result.token);
    showWorkspace();
    await loadPolicies();
  } catch (error) {
    loginMessage.textContent = error.message;
  }
}

function showWorkspace() {
  loginPanel.classList.add("hidden");
  workspacePanel.classList.remove("hidden");
}

function logout() {
  clearToken();
  workspacePanel.classList.add("hidden");
  loginPanel.classList.remove("hidden");
  policyList.innerHTML = "";
  clearForm();
}

async function loadPolicies() {
  try {
    const search = encodeURIComponent(document.getElementById("searchInput").value.trim());
    const policies = await apiRequest(`/policies${search ? `?search=${search}` : ""}`);
    policyList.innerHTML = policies.length ? policies.map(renderPolicy).join("") : "<p>No policy records found.</p>";
    workspaceMessage.textContent = `${policies.length} record(s) loaded.`;
  } catch (error) {
    workspaceMessage.textContent = error.message;
  }
}

// Build each policy card and expose edit/delete actions.
function renderPolicy(policy) {
  const safe = value => String(value || "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[char]));
  return `
    <article class="policy-card">
      <h3>${safe(policy.title)}</h3>
      <p class="policy-meta">${safe(policy.district)}, ${safe(policy.state)} · ${safe(policy.category)} · ${safe(policy.status)}</p>
      <p>${safe(policy.description)}</p>
      <div class="card-actions">
        <button class="button-secondary" onclick="editPolicy('${policy._id}')">Edit</button>
        <button onclick="deletePolicy('${policy._id}')">Delete</button>
      </div>
    </article>`;
}

// Populate the form so the same form can create or update a record.
async function editPolicy(id) {
  try {
    const policy = await apiRequest(`/policies/${id}`);
    document.getElementById("policyId").value = policy._id;
    ["title", "state", "district", "category", "status", "description"].forEach(key => {
      document.getElementById(key).value = policy[key] || "";
    });
    document.getElementById("formHeading").textContent = "Update policy";
    document.getElementById("saveButton").textContent = "Save changes";
    window.scrollTo({ top: 0, behavior: "smooth" });
  } catch (error) {
    workspaceMessage.textContent = error.message;
  }
}

async function savePolicy(event) {
  event.preventDefault();
  const id = document.getElementById("policyId").value;
  const payload = Object.fromEntries(["title", "state", "district", "category", "status", "description"]
    .map(key => [key, document.getElementById(key).value.trim()]));
  try {
    await apiRequest(id ? `/policies/${id}` : "/policies", {
      method: id ? "PUT" : "POST",
      body: JSON.stringify(payload)
    });
    workspaceMessage.textContent = id ? "Policy updated." : "Policy created.";
    clearForm();
    await loadPolicies();
  } catch (error) {
    workspaceMessage.textContent = error.message;
  }
}

async function deletePolicy(id) {
  if (!confirm("Delete this policy record?")) return;
  try {
    await apiRequest(`/policies/${id}`, { method: "DELETE" });
    workspaceMessage.textContent = "Policy deleted.";
    await loadPolicies();
  } catch (error) {
    workspaceMessage.textContent = error.message;
  }
}

function clearForm() {
  document.getElementById("policyForm").reset();
  document.getElementById("policyId").value = "";
  document.getElementById("formHeading").textContent = "Create policy";
  document.getElementById("saveButton").textContent = "Create policy";
}

// If a token was already stored in this browser, restore the workspace view.
if (getToken()) {
  showWorkspace();
  loadPolicies();
}
