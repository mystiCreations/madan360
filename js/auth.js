
"use strict";

/* =========================================================
   MADAN 360 — ACCOUNT & PROVIDER DASHBOARD
   Business registration requires admin approval.
   Approved businesses can publish services immediately.
   Uses shared variables and helpers from js/app.js.
========================================================= */

/* ---------- HELPERS ---------- */

function accountElement(id) {
  return document.getElementById(id);
}

function accountMessage(id, message, isError = false) {
  const element = accountElement(id);
  if (!element) return;

  element.textContent = message || "";
  element.classList.toggle("error", Boolean(isError));
  element.classList.toggle("success", !isError && Boolean(message));
}

function accountSetLoading(button, loading, loadingText, normalText) {
  if (!button) return;

  button.disabled = loading;
  button.textContent = loading ? loadingText : normalText;
}

function accountEscapeStatus(value) {
  return String(value || "")
    .replace(/_/g, " ")
    .replace(/\b\w/g, letter => letter.toUpperCase());
}

function accountClearStatusClasses(element) {
  if (!element) return;

  element.classList.remove(
    "pending",
    "approved",
    "rejected",
    "active",
    "success",
    "error"
  );
}

function accountFormatPrice(price) {
  if (price === null || price === undefined || price === "") {
    return "Price on request";
  }

  const number = Number(price);

  if (!Number.isFinite(number)) return "Price on request";

  return "₹" + number.toLocaleString("en-IN", {
    maximumFractionDigits: 2
  });
}

/* ---------- CATEGORY SELECTORS ---------- */

async function populateListingCategories() {
  const select = accountElement("listingCategory");
  if (!select) return;

  if (!Array.isArray(allCategories) || allCategories.length === 0) {
    await loadCategories();
  }

  const previousValue = select.value;

  select.replaceChildren();

  const placeholder = document.createElement("option");
  placeholder.value = "";
  placeholder.textContent = "Select a category";
  select.appendChild(placeholder);

  (Array.isArray(allCategories) ? allCategories : []).forEach(category => {
    const option = document.createElement("option");
    option.value = String(category.id);
    option.textContent = category.name;
    select.appendChild(option);
  });

  if (
    previousValue &&
    Array.from(select.options).some(option => option.value === previousValue)
  ) {
    select.value = previousValue;
  }
}

/* ---------- ACCOUNT REFRESH ---------- */

async function refreshAccount() {
  if (authRequestInProgress) return;

  authRequestInProgress = true;

  try {
    const client = window.supabaseClient;

    if (!client) {
      throw new Error("Supabase client is not initialized.");
    }

    const { data: sessionData, error: sessionError } =
      await client.auth.getSession();

    if (sessionError) throw sessionError;

    currentUser = sessionData.session?.user || null;

    const signedOut = accountElement("signedOut");
    const signedIn = accountElement("signedIn");

    if (!currentUser) {
      currentProfile = null;

      signedOut?.classList.remove("hidden");
      signedIn?.classList.add("hidden");
      return;
    }

    signedOut?.classList.add("hidden");
    signedIn?.classList.remove("hidden");

    const { data: profile, error: profileError } = await client
      .from("profiles")
      .select("id, full_name, phone, role")
      .eq("id", currentUser.id)
      .maybeSingle();

    if (profileError) throw profileError;

    currentProfile = profile;

    /* CREATE MISSING PROFILE */

    if (!currentProfile) {
      const metadata = currentUser.user_metadata || {};

      const newProfile = {
        id: currentUser.id,
        full_name: metadata.full_name || "",
        phone: metadata.phone || "",
        role: "customer"
      };

      const { data: insertedProfile, error: insertError } = await client
        .from("profiles")
        .insert(newProfile)
        .select("id, full_name, phone, role")
        .maybeSingle();

      if (insertError) {
        throw new Error(
          "Your account profile could not be created: " +
          insertError.message
        );
      }

      currentProfile = insertedProfile || newProfile;
    }

    const displayName =
      currentProfile.full_name ||
      currentUser.user_metadata?.full_name ||
      currentUser.email ||
      "Madan 360 member";

    const accountInfo = accountElement("accountInfo");
    if (accountInfo) accountInfo.textContent = displayName;

    const isAdmin = currentProfile.role === "admin";

    accountElement("adminNotice")?.classList.toggle("hidden", !isAdmin);
    accountElement("providerArea")?.classList.toggle("hidden", isAdmin);

    if (isAdmin) {
      accountElement("providerApplicationArea")?.classList.add("hidden");
      accountElement("providerDashboard")?.classList.add("hidden");

      const roleDisplay = accountElement("accountRoleDisplay");
      if (roleDisplay) {
        roleDisplay.textContent =
          "ADMIN ACCOUNT · " + (currentUser.email || "");
      }

      return;
    }

    await loadMyApplicationStatus(currentUser.id);

  } catch (error) {
    console.error("Account refresh failed:", error);

    accountMessage(
      "accountMessage",
      "Unable to load account details: " +
      (error.message || String(error)),
      true
    );

    if (currentUser) {
      accountElement("signedOut")?.classList.add("hidden");
      accountElement("signedIn")?.classList.remove("hidden");
    }
  } finally {
    authRequestInProgress = false;
  }
}

/* ---------- BUSINESS APPLICATION STATUS ---------- */

async function loadMyApplicationStatus(userId) {
  const statusElement = accountElement("applicationStatus");
  const applicationArea = accountElement("providerApplicationArea");
  const dashboard = accountElement("providerDashboard");
  const roleDisplay = accountElement("accountRoleDisplay");

  accountMessage("applicationStatus", "Checking your application…");

  try {
    const { data, error } = await window.supabaseClient
      .from("provider_applications")
      .select("id, business_name, status, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(1);

    if (error) throw error;

    accountClearStatusClasses(statusElement);

    if (!data || data.length === 0) {
      applicationArea?.classList.remove("hidden");
      dashboard?.classList.add("hidden");

      if (roleDisplay) {
        roleDisplay.textContent =
          "CUSTOMER ACCOUNT · " + (currentUser?.email || "");
      }

      accountMessage(
        "applicationStatus",
        "You have not submitted a business application yet."
      );

      if (typeof populateProviderCategories === "function") {
        await populateProviderCategories();
      }

      return;
    }

    const application = data[0];
    const status = String(application.status || "pending").toLowerCase();

    if (status === "approved") {
      applicationArea?.classList.add("hidden");
      dashboard?.classList.remove("hidden");

      if (roleDisplay) {
        roleDisplay.textContent =
          "APPROVED BUSINESS · " + (currentUser?.email || "");
      }

      statusElement?.classList.add("approved");

      accountMessage(
        "applicationStatus",
        "Approved: " + application.business_name +
        ". You can publish services immediately."
      );

      await populateListingCategories();
      await loadMyListings(userId);

      const phoneInput = accountElement("listingPhone");

      if (phoneInput && !phoneInput.value) {
        phoneInput.value =
          currentProfile?.phone ||
          currentUser?.user_metadata?.phone ||
          "";
      }

      return;
    }

    dashboard?.classList.add("hidden");
    applicationArea?.classList.remove("hidden");

    if (status === "rejected") {
      statusElement?.classList.add("rejected");

      accountMessage(
        "applicationStatus",
        "Application rejected: " + application.business_name +
        ". You may submit a new application."
      );

      if (typeof populateProviderCategories === "function") {
        await populateProviderCategories();
      }

      return;
    }

    statusElement?.classList.add("pending");

    accountMessage(
      "applicationStatus",
      "Pending review: " + application.business_name +
      ". Your business must be approved before you can publish services."
    );

    applicationArea?.classList.add("hidden");

  } catch (error) {
    console.error("Application status failed:", error);

    accountMessage(
      "applicationStatus",
      "Unable to check application status: " +
      (error.message || String(error)),
      true
    );
  }
}

/* ---------- LOAD BUSINESS LISTINGS ---------- */


/* ---------- UNIVERSAL LISTING FIELDS ---------- */

const listingTypeSelect = accountElement("listingType");
const listingDynamicFields = accountElement("listingDynamicFields");

function renderListingTypeFields() {
  if (!listingTypeSelect || !listingDynamicFields) return;

  const type = listingTypeSelect.value;

  const fields = {
    service: [],
    product: [
      ["quantity", "Stock quantity", "number"],
      ["condition", "Product condition", "text"]
    ],
    vehicle: [
      ["vehicle_type", "Vehicle type", "text"],
      ["capacity", "Passenger capacity", "number"]
    ],
    property: [
      ["property_type", "Property type", "text"],
      ["bedrooms", "Number of bedrooms", "number"],
      ["facilities", "Facilities", "text"]
    ],
    rental: [
      ["item_condition", "Item condition", "text"],
      ["deposit", "Security deposit (₹)", "number"]
    ],
    job: [
      ["work_type", "Type of work", "text"],
      ["experience", "Experience required", "text"]
    ]
  };

  listingDynamicFields.replaceChildren();

  (fields[type] || []).forEach(([name, labelText, inputType]) => {
    const wrapper = document.createElement("div");
    wrapper.className = "form-field";

    const label = document.createElement("label");
    label.htmlFor = "detail_" + name;
    label.textContent = labelText;

    const input = document.createElement("input");
    input.id = "detail_" + name;
    input.name = name;
    input.type = inputType;
    input.dataset.listingDetail = name;
    input.placeholder = labelText;

    if (inputType === "number") {
      input.min = "0";
    }

    wrapper.append(label, input);
    listingDynamicFields.appendChild(wrapper);
  });

  const priceUnitWrapper = document.createElement("div");
  priceUnitWrapper.className = "form-field";

  const priceUnitLabel = document.createElement("label");
  priceUnitLabel.htmlFor = "listingPriceUnit";
  priceUnitLabel.textContent = "Price charged";

  const priceUnit = document.createElement("select");
  priceUnit.id = "listingPriceUnit";
  priceUnit.name = "price_unit";

  [
    ["fixed", "Fixed price"],
    ["per_item", "Per item"],
    ["per_hour", "Per hour"],
    ["per_day", "Per day"],
    ["per_month", "Per month"],
    ["per_trip", "Per trip"]
  ].forEach(([value, label]) => {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = label;
    priceUnit.appendChild(option);
  });

  priceUnitWrapper.append(priceUnitLabel, priceUnit);
  listingDynamicFields.appendChild(priceUnitWrapper);
}

if (listingTypeSelect) {
  listingTypeSelect.addEventListener("change", renderListingTypeFields);
  renderListingTypeFields();
}


/* ---------- SUBMIT BUSINESS APPLICATION ---------- */

const providerApplicationForm = accountElement("providerForm");

if (providerApplicationForm) {
  providerApplicationForm.addEventListener("submit", async event => {
    event.preventDefault();

    if (!currentUser) {
      accountMessage(
        "accountMessage",
        "Please log in before submitting an application.",
        true
      );
      return;
    }

    const businessName =
      accountElement("businessName").value.trim();
    const phone =
      accountElement("businessPhone").value.trim();
    const categoryId =
      accountElement("providerCategory").value;
    const location =
      accountElement("businessLocation").value.trim();
    const description =
      accountElement("businessDescription").value.trim();
    const button = accountElement("applyProviderButton");

    if (
      !businessName ||
      !phone ||
      !categoryId ||
      !location ||
      !description
    ) {
      accountMessage(
        "accountMessage",
        "Please complete all business application fields.",
        true
      );
      return;
    }

    accountSetLoading(button, true, "Submitting…", "Submit application");

    try {
      const client = window.supabaseClient;

      const { data: existing, error: checkError } = await client
        .from("provider_applications")
        .select("id, status")
        .eq("user_id", currentUser.id)
        .eq("status", "pending")
        .limit(1);

      if (checkError) throw checkError;

      if (existing?.length) {
        accountMessage(
          "accountMessage",
          "You already have an application awaiting review."
        );

        await loadMyApplicationStatus(currentUser.id);
        return;
      }

      const { error } = await client
        .from("provider_applications")
        .insert({
          user_id: currentUser.id,
          business_name: businessName,
          phone,
          category_id: Number(categoryId),
          location,
          description,
          status: "pending"
        });

      if (error) throw error;

      accountMessage(
        "accountMessage",
        "Business application submitted. You can publish services after approval."
      );

      providerApplicationForm.reset();
      await loadMyApplicationStatus(currentUser.id);

    } catch (error) {
      console.error("Business application submission failed:", error);

      accountMessage(
        "accountMessage",
        "Application submission failed: " +
        (error.message || String(error)),
        true
      );
    } finally {
      accountSetLoading(
        button,
        false,
        "Submitting…",
        "Submit application"
      );
    }
  });
}

/* ---------- UNIVERSAL LISTING FIELDS ---------- */

const listingTypeSelect = accountElement("listingType");
const listingDynamicFields = accountElement("listingDynamicFields");

function renderListingTypeFields() {
  if (!listingTypeSelect || !listingDynamicFields) return;

  const type = listingTypeSelect.value;

  const fields = {
    service: [],
    product: [
      ["quantity", "Stock quantity", "number"],
      ["condition", "Product condition", "text"]
    ],
    vehicle: [
      ["vehicle_type", "Vehicle type", "text"],
      ["capacity", "Passenger capacity", "number"]
    ],
    property: [
      ["property_type", "Property type", "text"],
      ["bedrooms", "Number of bedrooms", "number"],
      ["facilities", "Facilities", "text"]
    ],
    rental: [
      ["item_condition", "Item condition", "text"],
      ["deposit", "Security deposit (₹)", "number"]
    ],
    job: [
      ["work_type", "Type of work", "text"],
      ["experience", "Experience required", "text"]
    ]
  };

  listingDynamicFields.replaceChildren();

  (fields[type] || []).forEach(([name, labelText, inputType]) => {
    const wrapper = document.createElement("div");
    wrapper.className = "form-field";

    const label = document.createElement("label");
    label.htmlFor = "detail_" + name;
    label.textContent = labelText;

    const input = document.createElement("input");
    input.id = "detail_" + name;
    input.name = name;
    input.type = inputType;
    input.dataset.listingDetail = name;
    input.placeholder = labelText;

    if (inputType === "number") {
      input.min = "0";
    }

    wrapper.append(label, input);
    listingDynamicFields.appendChild(wrapper);
  });

  const priceUnitWrapper = document.createElement("div");
  priceUnitWrapper.className = "form-field";

  const priceUnitLabel = document.createElement("label");
  priceUnitLabel.htmlFor = "listingPriceUnit";
  priceUnitLabel.textContent = "Price charged";

  const priceUnit = document.createElement("select");
  priceUnit.id = "listingPriceUnit";
  priceUnit.name = "price_unit";

  [
    ["fixed", "Fixed price"],
    ["per_item", "Per item"],
    ["per_hour", "Per hour"],
    ["per_day", "Per day"],
    ["per_month", "Per month"],
    ["per_trip", "Per trip"]
  ].forEach(([value, label]) => {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = label;
    priceUnit.appendChild(option);
  });

  priceUnitWrapper.append(priceUnitLabel, priceUnit);
  listingDynamicFields.appendChild(priceUnitWrapper);
}

if (listingTypeSelect) {
  listingTypeSelect.addEventListener("change", renderListingTypeFields);
  renderListingTypeFields();
}

/* ---------- PUBLISH SERVICE IMMEDIATELY ---------- */

const listingForm = accountElement("listingForm");

if (listingForm) {
  listingForm.addEventListener("submit", async event => {
    event.preventDefault();

    if (!currentUser) {
      accountMessage(
        "listingFormMessage",
        "Please log in to publish a service.",
        true
      );
      return;
    }

    const title = accountElement("listingTitle").value.trim();
    const categoryId = accountElement("listingCategory").value;
    const description =
      accountElement("listingDescription").value.trim();
    const priceText = accountElement("listingPrice").value.trim();
    const phone = accountElement("listingPhone").value.trim();
    const location = accountElement("listingLocation").value.trim();
    const button = accountElement("publishListingButton");

    if (!title || !categoryId || !description || !location) {
      accountMessage(
        "listingFormMessage",
        "Please complete the service name, category, description and location.",
        true
      );
      return;
    }

    let price = null;

    if (priceText !== "") {
      price = Number(priceText);

      if (!Number.isFinite(price) || price < 0) {
        accountMessage(
          "listingFormMessage",
          "Enter a valid non-negative price.",
          true
        );
        return;
      }
    }

    accountSetLoading(button, true, "Publishing…", "Publish service");

    try {
      const client = window.supabaseClient;

      /* Verify that this business has been approved. */
      const { data: applications, error: applicationError } = await client
        .from("provider_applications")
        .select("id")
        .eq("user_id", currentUser.id)
        .eq("status", "approved")
        .limit(1);

      if (applicationError) throw applicationError;

      if (!applications || applications.length === 0) {
        throw new Error(
          "Your business must be approved before publishing services."
        );
      }

      /* Publish as active instead of pending. */
      
const listingType = accountElement("listingType")?.value || "service";

const details = {};

document.querySelectorAll("[data-listing-detail]").forEach(input => {
  if (input.value.trim() !== "") {
    details[input.dataset.listingDetail] =
      input.type === "number" ? Number(input.value) : input.value.trim();
  }
});

const listing = {
  owner_id: currentUser.id,
  category_id: Number(categoryId),
  title,
  description,
  price,
  location,
  contact_phone: phone || currentProfile?.phone || null,
  listing_type: listingType,
  status: "active",
  details,
  price_unit: accountElement("listingPriceUnit")?.value || "fixed",
  availability_status: "available",
  quantity: listingType === "product" && details.quantity !== undefined
    ? details.quantity
    : null
};


      const { error: insertError } = await client
        .from("listings")
        .insert(listing);

      if (insertError) throw insertError;

      listingForm.reset();

      const phoneInput = accountElement("listingPhone");

      if (phoneInput) {
        phoneInput.value =
          currentProfile?.phone ||
          currentUser?.user_metadata?.phone ||
          "";
      }

      accountMessage(
        "listingFormMessage",
        "Service published successfully! It is now active and available to customers."
      );

      await loadMyListings(currentUser.id);

      /* Refresh public marketplace listings if the function exists. */
      if (typeof loadTrendingListings === "function") {
        await loadTrendingListings();
      }

    } catch (error) {
      console.error("Service publishing failed:", error);

      accountMessage(
        "listingFormMessage",
        "Unable to publish service: " +
        (error.message || String(error)),
        true
      );
    } finally {
      accountSetLoading(
        button,
        false,
        "Publishing…",
        "Publish service"
      );
    }
  });
}

/* ---------- LOG OUT ---------- */

const logoutButton = accountElement("logoutButton");

if (logoutButton) {
  logoutButton.addEventListener("click", async () => {
    accountSetLoading(logoutButton, true, "Logging out…", "Log out");

    try {
      const { error } = await window.supabaseClient.auth.signOut();

      if (error) throw error;

      currentUser = null;
      currentProfile = null;

      accountElement("signedIn")?.classList.add("hidden");
      accountElement("signedOut")?.classList.remove("hidden");

      window.location.href = "./login.html";

    } catch (error) {
      accountMessage(
        "accountMessage",
        "Unable to log out: " + (error.message || String(error)),
        true
      );

      accountSetLoading(
        logoutButton,
        false,
        "Logging out…",
        "Log out"
      );
    }
  });
}

/* ---------- BRAND HOME LINK ---------- */

const brandHome = accountElement("brandHome");

if (brandHome) {
  brandHome.addEventListener("click", event => {
    event.preventDefault();

    if (typeof closeBusinessDetails === "function") {
      closeBusinessDetails();
    }

    accountElement("categoryPage")?.classList.add("hidden");
    accountElement("businessDetails")?.classList.add("hidden");
    accountElement("home")?.classList.remove("hidden");
    accountElement("marketplaceTop")?.classList.remove("hidden");
    accountElement("account")?.classList.remove("hidden");

    document.querySelectorAll(".bottom-nav [data-target]").forEach(button => {
      button.classList.toggle(
        "active",
        button.dataset.target === "marketplaceTop"
      );
    });

    window.scrollTo({ top: 0, behavior: "smooth" });
  });
}

/* ---------- AUTH SESSION CHANGES ---------- */

if (window.supabaseClient) {
  window.supabaseClient.auth.onAuthStateChange(event => {
    if (
      event === "SIGNED_IN" ||
      event === "SIGNED_OUT" ||
      event === "USER_UPDATED" ||
      event === "INITIAL_SESSION" ||
      event === "TOKEN_REFRESHED"
    ) {
      Promise.resolve().then(() => refreshAccount());
    }
  });
}

/* ---------- STARTUP ---------- */

refreshAccount();
