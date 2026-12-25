
"use strict";

/* =========================================================
   MADAN 360 — ACCOUNT & PROVIDER DASHBOARD
   Uses shared variables and helpers from js/app.js
========================================================= */

const accountClient = window.supabaseClient;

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
    try {
      await loadCategories();
    } catch (error) {
      console.error("Unable to load listing categories:", error);
    }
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

    /* LOAD PROFILE */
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
        role: metadata.requested_role === "provider"
          ? "provider"
          : "customer"
      };

      const { data: insertedProfile, error: insertError } = await client
        .from("profiles")
        .insert(newProfile)
        .select("id, full_name, phone, role")
        .maybeSingle();

      if (insertError) {
        throw new Error(
          "Your account is signed in, but its profile could not be loaded: " +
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

    if (accountElement("accountInfo")) {
      accountElement("accountInfo").textContent = displayName;
    }

    const isAdmin = currentProfile.role === "admin";

    accountElement("adminNotice")?.classList.toggle("hidden", !isAdmin);
    accountElement("providerArea")?.classList.toggle("hidden", isAdmin);

    if (isAdmin) {
      accountElement("providerApplicationArea")?.classList.add("hidden");
      accountElement("providerDashboard")?.classList.add("hidden");

      accountElement("accountRoleDisplay").textContent =
        "ADMIN ACCOUNT · " + (currentUser.email || "");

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

/* ---------- PROVIDER APPLICATION STATUS ---------- */

async function loadMyApplicationStatus(userId) {
  accountMessage("applicationStatus", "Checking your application…");

  const statusElement = accountElement("applicationStatus");
  const applicationArea = accountElement("providerApplicationArea");
  const dashboard = accountElement("providerDashboard");
  const roleDisplay = accountElement("accountRoleDisplay");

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

      await populateProviderCategories();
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

      if (statusElement) {
        statusElement.classList.add("approved");
      }

      accountMessage(
        "applicationStatus",
        "Approved: " + application.business_name +
        ". You can now submit service listings."
      );

      await populateListingCategories();
      await loadMyListings(userId);

      /* Pre-fill the contact number when available. */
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
      if (statusElement) {
        statusElement.classList.add("rejected");
      }

      accountMessage(
        "applicationStatus",
        "Application rejected: " + application.business_name +
        ". You may review your details and submit a new application."
      );

      await populateProviderCategories();
      return;
    }

    if (statusElement) {
      statusElement.classList.add("pending");
    }

    accountMessage(
      "applicationStatus",
      "Pending review: " + application.business_name +
      ". Please wait for the administrator's decision."
    );

    /* Do not allow duplicate applications while pending. */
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

/* ---------- LOAD PROVIDER'S OWN LISTINGS ---------- */

async function loadMyListings(userId) {
  const container = accountElement("myListings");

  if (!container) return;

  container.replaceChildren();

  const loading = document.createElement("div");
  loading.className = "empty-state";
  loading.textContent = "Loading your services…";
  container.appendChild(loading);

  try {
    const { data, error } = await window.supabaseClient
      .from("listings")
      .select(
        "id, title, description, price, location, status, created_at, listing_type"
      )
      .eq("owner_id", userId)
      .order("created_at", { ascending: false });

    if (error) throw error;

    container.replaceChildren();

    if (!data || data.length === 0) {
      const empty = document.createElement("div");
      empty.className = "empty-state";
      empty.textContent =
        "You haven't submitted any service listings yet.";
      container.appendChild(empty);
      return;
    }

    data.forEach(listing => {
      const card = document.createElement("article");
      card.className = "dashboard-listing-card";

      const title = document.createElement("h4");
      title.textContent = listing.title || "Untitled service";
      card.appendChild(title);

      const description = document.createElement("p");
      description.textContent =
        listing.description || "No description provided.";
      card.appendChild(description);

      const location = document.createElement("p");
      location.textContent = "Location: " + (listing.location || "Not specified");
      card.appendChild(location);

      const price = document.createElement("p");
      price.textContent = "Price: " + accountFormatPrice(listing.price);
      card.appendChild(price);

      const status = document.createElement("span");
      status.className = "listing-status";
      status.textContent =
        "Status: " + accountEscapeStatus(listing.status || "pending");
      card.appendChild(status);

      container.appendChild(card);
    });

    accountMessage(
      "myListingsMessage",
      "Loaded " + data.length + " of your service listing(s)."
    );

  } catch (error) {
    console.error("Loading provider listings failed:", error);

    container.replaceChildren();

    const message = document.createElement("div");
    message.className = "empty-state";
    message.textContent = "Unable to load your listings.";
    container.appendChild(message);

    accountMessage(
      "myListingsMessage",
      "Unable to load listings: " +
      (error.message || String(error)),
      true
    );
  }
}

/* ---------- SUBMIT PROVIDER APPLICATION ---------- */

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

    const businessName = accountElement("businessName").value.trim();
    const phone = accountElement("businessPhone").value.trim();
    const categoryId = accountElement("providerCategory").value;
    const location = accountElement("businessLocation").value.trim();
    const description = accountElement("businessDescription").value.trim();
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
        "Your business application was submitted successfully."
      );

      providerApplicationForm.reset();
      await loadMyApplicationStatus(currentUser.id);

    } catch (error) {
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

/* ---------- PUBLISH SERVICE LISTING ---------- */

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
    const description = accountElement("listingDescription").value.trim();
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

    accountSetLoading(button, true, "Submitting…", "Publish service");

    try {
      /*
       * Confirm that the user currently has an approved application.
       * Supabase RLS must also enforce provider authorization.
       */
      const { data: applications, error: applicationError } =
        await window.supabaseClient
          .from("provider_applications")
          .select("id, status")
          .eq("user_id", currentUser.id)
          .eq("status", "approved")
          .limit(1);

      if (applicationError) throw applicationError;

      if (!applications || applications.length === 0) {
        throw new Error(
          "An approved business application is required to publish services."
        );
      }

      const listing = {
        owner_id: currentUser.id,
        category_id: Number(categoryId),
        title,
        description,
        price,
        location,
        contact_phone: phone || currentProfile?.phone || null,
        listing_type: "service",
        status: "pending"
      };

      const { error: insertError } = await window.supabaseClient
        .from("listings")
        .insert(listing);

      if (insertError) throw insertError;

      listingForm.reset();

      if (accountElement("listingPhone")) {
        accountElement("listingPhone").value =
          currentProfile?.phone ||
          currentUser?.user_metadata?.phone ||
          "";
      }

      accountMessage(
        "listingFormMessage",
        "Service submitted successfully. It is pending review before appearing publicly."
      );

      await loadMyListings(currentUser.id);

    } catch (error) {
      console.error("Service submission failed:", error);

      accountMessage(
        "listingFormMessage",
        "Unable to submit service: " +
        (error.message || String(error)),
        true
      );
    } finally {
      accountSetLoading(
        button,
        false,
        "Submitting…",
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
      /*
       * Defer account queries until the auth callback has completed.
       */
      Promise.resolve().then(() => refreshAccount());
    }
  });
}

/* ---------- STARTUP ---------- */

refreshAccount();
