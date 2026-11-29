const API_BASE_URL = "https://api.freeprojectapi.com";

const state = {
  employees: [],
  departments: [],
  selectedDept: "",
  selectedType: "",
  viewMode: "cards" // "cards" | "table"
};

const els = {
  openDrawerBtn: document.getElementById("openDrawerBtn"),
  closeDrawerBtn: document.getElementById("closeDrawerBtn"),
  cancelDrawerBtn: document.getElementById("cancelDrawerBtn"),
  drawerOverlay: document.getElementById("drawerOverlay"),
  drawerTitle: document.getElementById("drawerTitle"),
  employeeForm: document.getElementById("employeeForm"),
  submitEmployeeBtn: document.getElementById("submitEmployeeBtn"),
  employeeId: document.getElementById("employeeId"),
  fullName: document.getElementById("fullName"),
  email: document.getElementById("email"),
  phone: document.getElementById("phone"),
  gender: document.getElementById("gender"),
  departmentId: document.getElementById("departmentId"),
  designationId: document.getElementById("designationId"),
  employeeType: document.getElementById("employeeType"),
  dateOfJoining: document.getElementById("dateOfJoining"),
  salary: document.getElementById("salary"),
  deptFilterNav: document.getElementById("deptFilterNav"),
  typeFilterNav: document.getElementById("typeFilterNav"),
  searchInput: document.getElementById("searchInput"),
  gridViewBtn: document.getElementById("gridViewBtn"),
  tableViewBtn: document.getElementById("tableViewBtn"),
  cardsContainer: document.getElementById("cardsContainer"),
  tableContainer: document.getElementById("tableContainer"),
  employeeTableBody: document.getElementById("employeeTableBody"),
  kpiTotal: document.getElementById("kpiTotal"),
  kpiPermanent: document.getElementById("kpiPermanent"),
  kpiDepts: document.getElementById("kpiDepts"),
  kpiPayroll: document.getElementById("kpiPayroll"),
  toastBanner: document.getElementById("toastBanner")
};

function showToast(type, message) {
  els.toastBanner.textContent = message;
  els.toastBanner.className = `toast toast-${type}`;
}

function hideToast() {
  els.toastBanner.textContent = "";
  els.toastBanner.className = "toast hidden";
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function getInitials(name) {
  const parts = String(name || "EM").trim().split(/\s+/);
  return parts
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");
}

function formatDate(dateStr) {
  if (!dateStr) return "-";
  const d = new Date(dateStr);
  return Number.isNaN(d.getTime()) ? String(dateStr) : d.toLocaleDateString();
}

async function apiFetch(path, options = {}) {
  const headers = {
    ...(options.body ? { "Content-Type": "application/json" } : {}),
    ...(options.headers || {})
  };

  const res = await fetch(`${API_BASE_URL}${path}`, { ...options, headers });
  const rawText = await res.text();
  let data = null;

  if (rawText) {
    try {
      data = JSON.parse(rawText);
    } catch {
      data = rawText;
    }
  }

  if (!res.ok) {
    const errMsg =
      (data && typeof data === "object" && (data.message || data.title)) ||
      `HTTP ${res.status}`;
    throw new Error(errMsg);
  }

  if (data && typeof data === "object" && "result" in data) {
    if (data.result === false) {
      throw new Error(data.message || "Request failed.");
    }
    return data.data !== undefined ? data.data : data;
  }

  return data;
}

function renderSidebarDepartments() {
  const buttons = [
    `<button type="button" class="filter-item ${state.selectedDept === "" ? "active" : ""}" data-dept="">All Departments</button>`
  ];
  const selectOptions = ['<option value="">Select Department</option>'];

  for (const dept of state.departments) {
    const id = String(dept.departmentId ?? dept.id);
    const name = dept.departmentName ?? dept.name ?? `Department #${id}`;
    const isActive = state.selectedDept === id ? "active" : "";
    buttons.push(
      `<button type="button" class="filter-item ${isActive}" data-dept="${escapeHtml(id)}">${escapeHtml(name)}</button>`
    );
    selectOptions.push(`<option value="${escapeHtml(id)}">${escapeHtml(name)}</option>`);
  }

  els.deptFilterNav.innerHTML = buttons.join("");
  els.departmentId.innerHTML = selectOptions.join("");
}

async function loadDepartments() {
  try {
    const data = await apiFetch("/api/EmployeeApp/GetDepartments");
    state.departments = Array.isArray(data) ? data : [];
    renderSidebarDepartments();
  } catch (err) {
    showToast("error", `Failed to load departments: ${err.message}`);
  }
}

async function loadDesignations(deptId, selectedDesignationId = "") {
  if (!deptId) {
    els.designationId.innerHTML = '<option value="">Select Dept First</option>';
    els.designationId.disabled = true;
    return;
  }

  els.designationId.disabled = true;
  els.designationId.innerHTML = '<option value="">Loading...</option>';

  try {
    const data = await apiFetch(
      `/api/EmployeeApp/GetDesignationsByDeptId?deptId=${encodeURIComponent(deptId)}`
    );
    const list = Array.isArray(data) ? data : [];
    const options = ['<option value="">Select Designation</option>'];

    for (const item of list) {
      const id = item.designationId ?? item.id;
      const name = item.designationName ?? item.name ?? `Designation #${id}`;
      options.push(`<option value="${escapeHtml(id)}">${escapeHtml(name)}</option>`);
    }

    els.designationId.innerHTML = options.join("");
    els.designationId.disabled = false;

    if (selectedDesignationId) {
      els.designationId.value = String(selectedDesignationId);
    }
  } catch (err) {
    els.designationId.innerHTML = '<option value="">Select Designation</option>';
    els.designationId.disabled = false;
    showToast("error", `Failed to load designations: ${err.message}`);
  }
}

function updateKpis() {
  const total = state.employees.length;
  const permanent = state.employees.filter(
    (e) => String(e.employeeType).toLowerCase() === "permanent"
  ).length;
  const payroll = state.employees.reduce((sum, e) => sum + (Number(e.salary) || 0), 0);

  els.kpiTotal.textContent = total;
  els.kpiPermanent.textContent = permanent;
  els.kpiDepts.textContent = state.departments.length;
  els.kpiPayroll.textContent = `Rs. ${payroll.toLocaleString()}`;
}

function getFilteredEmployees() {
  const query = els.searchInput.value.trim().toLowerCase();

  return state.employees.filter((emp) => {
    const matchesDept =
      !state.selectedDept || String(emp.departmentId) === String(state.selectedDept);
    const matchesType =
      !state.selectedType ||
      String(emp.employeeType).toLowerCase() === state.selectedType.toLowerCase();
    const matchesQuery =
      !query ||
      [emp.fullName, emp.email, emp.phone, emp.departmentName, emp.designationName]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(query));

    return matchesDept && matchesType && matchesQuery;
  });
}

function renderWorkspace() {
  updateKpis();
  const list = getFilteredEmployees();

  if (state.viewMode === "cards") {
    els.cardsContainer.classList.remove("hidden");
    els.tableContainer.classList.add("hidden");

    if (!list.length) {
      els.cardsContainer.innerHTML =
        '<div class="empty-box">No employees match your current filters.</div>';
      return;
    }

    els.cardsContainer.innerHTML = list
      .map((emp) => {
        const id = emp.employeeId ?? emp.id;
        const dept = emp.departmentName || `Dept #${emp.departmentId || "-"}`;
        const role = emp.designationName || `Role #${emp.designationId || "-"}`;
        const salary = Number(emp.salary || 0).toLocaleString();

        return `
          <article class="emp-card">
            <div class="emp-card-top">
              <div class="avatar">${escapeHtml(getInitials(emp.fullName))}</div>
              <div>
                <div class="emp-name">${escapeHtml(emp.fullName)}</div>
                <div class="emp-role">${escapeHtml(role)}</div>
              </div>
            </div>

            <div class="tag-row">
              <span class="tag">${escapeHtml(dept)}</span>
              <span class="tag tag-type">${escapeHtml(emp.employeeType || "Unspecified")}</span>
            </div>

            <div class="emp-meta">
              <div>Email: <strong>${escapeHtml(emp.email)}</strong></div>
              <div>Phone: <strong>${escapeHtml(emp.phone || "-")}</strong></div>
              <div>Joined: <strong>${escapeHtml(formatDate(emp.dateOfJoining))}</strong></div>
              <div>Salary: <strong>Rs. ${escapeHtml(salary)}</strong></div>
            </div>

            <div class="emp-card-actions">
              <button type="button" class="btn btn-warn" data-action="edit" data-id="${escapeHtml(id)}">Edit</button>
              <button type="button" class="btn btn-danger" data-action="delete" data-id="${escapeHtml(id)}">Delete</button>
            </div>
          </article>
        `;
      })
      .join("");
  } else {
    els.cardsContainer.classList.add("hidden");
    els.tableContainer.classList.remove("hidden");

    if (!list.length) {
      els.employeeTableBody.innerHTML =
        '<tr><td colspan="7" style="text-align:center;color:var(--muted);">No employees match your current filters.</td></tr>';
      return;
    }

    els.employeeTableBody.innerHTML = list
      .map((emp) => {
        const id = emp.employeeId ?? emp.id;
        const dept = emp.departmentName || emp.departmentId || "-";
        const role = emp.designationName || emp.designationId || "-";
        const salary = Number(emp.salary || 0).toLocaleString();

        return `
          <tr>
            <td><strong>${escapeHtml(emp.fullName)}</strong><br><span class="muted">EMP-${escapeHtml(id)}</span></td>
            <td>${escapeHtml(emp.email)}<br><span class="muted">${escapeHtml(emp.phone || "-")}</span></td>
            <td>${escapeHtml(dept)}<br><span class="muted">${escapeHtml(role)}</span></td>
            <td><span class="tag tag-type">${escapeHtml(emp.employeeType || "-")}</span></td>
            <td>${escapeHtml(formatDate(emp.dateOfJoining))}</td>
            <td>Rs. ${escapeHtml(salary)}</td>
            <td>
              <button type="button" class="btn btn-warn" data-action="edit" data-id="${escapeHtml(id)}">Edit</button>
              <button type="button" class="btn btn-danger" data-action="delete" data-id="${escapeHtml(id)}">Delete</button>
            </td>
          </tr>
        `;
      })
      .join("");
  }
}

async function loadEmployees() {
  try {
    const data = await apiFetch("/api/EmployeeApp/GetEmployees");
    state.employees = Array.isArray(data) ? data : [];
    renderWorkspace();
  } catch (err) {
    state.employees = [];
    renderWorkspace();
    showToast("error", `Failed to load employees: ${err.message}`);
  }
}

function openDrawer(mode, employee = null) {
  hideToast();
  els.employeeForm.reset();
  els.employeeId.value = "";
  els.designationId.innerHTML = '<option value="">Select Dept First</option>';
  els.designationId.disabled = true;

  if (mode === "edit" && employee) {
    els.drawerTitle.textContent = "Edit Employee";
    els.submitEmployeeBtn.textContent = "Update Employee";
    els.employeeId.value = employee.employeeId ?? employee.id ?? "";
    els.fullName.value = employee.fullName ?? "";
    els.email.value = employee.email ?? "";
    els.phone.value = employee.phone ?? "";
    els.gender.value = employee.gender ?? "";
    els.departmentId.value = employee.departmentId ?? "";
    els.employeeType.value = employee.employeeType ?? "";
    els.dateOfJoining.value = employee.dateOfJoining
      ? String(employee.dateOfJoining).split("T")[0]
      : "";
    els.salary.value = employee.salary ?? "";

    if (employee.departmentId) {
      loadDesignations(employee.departmentId, employee.designationId);
    }
  } else {
    els.drawerTitle.textContent = "Add Employee";
    els.submitEmployeeBtn.textContent = "Save Employee";
  }

  els.drawerOverlay.classList.remove("hidden");
  els.fullName.focus();
}

function closeDrawer() {
  els.drawerOverlay.classList.add("hidden");
}

function getFormPayload(id = 0) {
  const fullName = els.fullName.value.trim();
  const email = els.email.value.trim();
  const phone = els.phone.value.trim();

  if (!fullName || !email) {
    throw new Error("Full Name and Email are required.");
  }
  if (phone && !/^\d{10}$/.test(phone)) {
    throw new Error("Phone must be 10 digits.");
  }

  return {
    employeeId: Number(id) || 0,
    fullName,
    email,
    phone,
    gender: els.gender.value,
    departmentId: Number(els.departmentId.value) || 0,
    designationId: Number(els.designationId.value) || 0,
    employeeType: els.employeeType.value,
    dateOfJoining: els.dateOfJoining.value
      ? new Date(els.dateOfJoining.value).toISOString()
      : null,
    salary: Number(els.salary.value) || 0
  };
}

async function handleSaveSubmit(event) {
  event.preventDefault();
  hideToast();

  const existingId = els.employeeId.value;
  try {
    const payload = getFormPayload(existingId || 0);

    if (existingId) {
      await apiFetch(`/api/EmployeeApp/UpdateEmployee?id=${encodeURIComponent(existingId)}`, {
        method: "PUT",
        body: JSON.stringify(payload)
      });
      showToast("success", "Employee updated successfully.");
    } else {
      await apiFetch("/api/EmployeeApp/CreateEmployee", {
        method: "POST",
        body: JSON.stringify(payload)
      });
      showToast("success", "New employee added.");
    }

    closeDrawer();
    await loadEmployees();
  } catch (err) {
    showToast("error", err.message);
  }
}

async function handleEdit(id) {
  hideToast();
  try {
    const emp = await apiFetch(`/api/EmployeeApp/${encodeURIComponent(id)}`);
    openDrawer("edit", emp);
  } catch (err) {
    showToast("error", `Could not fetch employee: ${err.message}`);
  }
}

async function handleDelete(id) {
  if (!confirm("Delete this employee record?")) return;
  hideToast();

  try {
    await apiFetch(`/api/EmployeeApp/DeleteEmployee?id=${encodeURIComponent(id)}`, {
      method: "DELETE"
    });
    showToast("success", "Employee deleted.");
    await loadEmployees();
  } catch (err) {
    showToast("error", `Delete failed: ${err.message}`);
  }
}

function bindEvents() {
  els.openDrawerBtn.addEventListener("click", () => openDrawer("create"));
  els.closeDrawerBtn.addEventListener("click", closeDrawer);
  els.cancelDrawerBtn.addEventListener("click", closeDrawer);

  els.drawerOverlay.addEventListener("click", (e) => {
    if (e.target === els.drawerOverlay) closeDrawer();
  });

  els.departmentId.addEventListener("change", (e) => {
    loadDesignations(e.target.value);
  });

  els.employeeForm.addEventListener("submit", handleSaveSubmit);
  els.searchInput.addEventListener("input", renderWorkspace);

  els.deptFilterNav.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-dept]");
    if (!btn) return;
    state.selectedDept = btn.dataset.dept;
    els.deptFilterNav
      .querySelectorAll(".filter-item")
      .forEach((b) => b.classList.toggle("active", b === btn));
    renderWorkspace();
  });

  els.typeFilterNav.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-type]");
    if (!btn) return;
    state.selectedType = btn.dataset.type;
    els.typeFilterNav
      .querySelectorAll(".filter-item")
      .forEach((b) => b.classList.toggle("active", b === btn));
    renderWorkspace();
  });

  els.gridViewBtn.addEventListener("click", () => {
    state.viewMode = "cards";
    els.gridViewBtn.classList.add("active");
    els.tableViewBtn.classList.remove("active");
    renderWorkspace();
  });

  els.tableViewBtn.addEventListener("click", () => {
    state.viewMode = "table";
    els.tableViewBtn.classList.add("active");
    els.gridViewBtn.classList.remove("active");
    renderWorkspace();
  });

  document.querySelector(".main-area").addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-action]");
    if (!btn) return;
    const { action, id } = btn.dataset;
    if (action === "edit") handleEdit(id);
    if (action === "delete") handleDelete(id);
  });
}

async function init() {
  bindEvents();
  await Promise.all([loadDepartments(), loadEmployees()]);
}

init();