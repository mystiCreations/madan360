
"use strict";

/* =========================================================
   MADAN 360 — ACCOUNT & PROVIDER DASHBOARD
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
    "pending", "approved", "rejected",
    "active", "success", "error"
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

  if (!Array.isArray(allCategories) || !allCategories.length) {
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

/* ---------- STYLED EDIT FORM HELPERS ---------- */

function accountCreateEditField(form, listing, labelText, name, value, type = "text") {
  const wrapper = document.createElement("div");
  wrapper.className = "form-field";
  wrapper.style.marginBottom = "14px";

  const label = document.createElement("label");
  label.textContent = labelText;
  label.htmlFor = "edit_" + listing.id + "_" + name;
  label.style.display = "block";
  label.style.marginBottom = "6px";
  label.style.fontWeight = "600";

  const input = document.createElement(
    type === "textarea" ? "textarea" : "input"
  );

  input.id = label.htmlFor;
  input.name = name;

  if (type !== "textarea") {
    input.type = type;
  }

  input.value = value ?? "";
  input.required = ["title", "description", "location"].includes(name);
  input.style.width = "100%";
  input.style.boxSizing = "border-box";
  input.style.padding = "11px 12px";
  input.style.border = "1px solid #d5ddd8";
  input.style.borderRadius = "9px";
  input.style.background = "#ffffff";
  input.style.color = "#1f2937";
  input.style.font = "inherit";

  if (type === "textarea") {
    input.rows = 3;
    input.style.resize = "vertical";
  }

  if (type === "number") {
    input.min = "0";
    input.step = "any";
  }

  wrapper.append(label, input);
  form.appendChild(wrapper);

  return input;
}

/* ---------- LOAD AND MANAGE MY LISTINGS ---------- */

async function loadMyListings(userId) {
  const container = accountElement("myListings");
  if (!container) return;

  container.replaceChildren();

  try {
    const { data, error } = await window.supabaseClient
      .from("listings")
      .select(
        "id, title, description, price, location, status, listing_type, details, price_unit, availability_status, quantity, category_id, created_at"
      )
      .eq("owner_id", userId)
      .order("created_at", { ascending: false });

    if (error) throw error;

    if (!data || !data.length) {
      const empty = document.createElement("div");
      empty.className = "empty-state";
      empty.textContent = "You haven't published any listings yet.";
      container.appendChild(empty);
      accountMessage("myListingsMessage", "");
      return;
    }

    data.forEach(listing => {
      const card = document.createElement("article");
      card.className = "dashboard-listing-card";
      card.dataset.listingId = listing.id;

      const heading = document.createElement("h4");
      heading.textContent = listing.title || "Untitled listing";
      card.appendChild(heading);

      const type = document.createElement("p");
      type.textContent =
        "Type: " + accountEscapeStatus(listing.listing_type || "service");
      card.appendChild(type);

      const description = document.createElement("p");
      description.textContent = listing.description || "No description.";
      card.appendChild(description);

      const location = document.createElement("p");
      location.textContent = "Location: " + (listing.location || "Not specified");
      card.appendChild(location);

      const price = document.createElement("p");
      price.textContent =
        "Price: " + accountFormatPrice(listing.price) +
        (listing.price_unit && listing.price_unit !== "fixed"
          ? " · " + listing.price_unit.replace(/_/g, " ")
          : "");
      card.appendChild(price);

      const status = document.createElement("p");
      status.textContent =
        "Publication status: " +
        accountEscapeStatus(listing.status || "pending");
      card.appendChild(status);

      const isAvailable =
        (listing.availability_status || "available") === "available";

      const availability = document.createElement("p");
      availability.className = "listing-availability";
      availability.textContent =
        "Availability: " + accountEscapeStatus(
          listing.availability_status || "available"
        );
      card.appendChild(availability);

      const details = listing.details || {};

      Object.entries(details).forEach(([key, value]) => {
        if (value === null || value === undefined || value === "") return;

        const detail = document.createElement("p");
        detail.textContent =
          accountEscapeStatus(key) + ": " + String(value);
        card.appendChild(detail);
      });

      const actions = document.createElement("div");
      actions.className = "listing-actions";
      actions.style.display = "flex";
      actions.style.flexWrap = "wrap";
      actions.style.gap = "8px";
      actions.style.marginTop = "12px";

      /* EDIT BUTTON */

      const editButton = document.createElement("button");
      editButton.type = "button";
      editButton.textContent = "Edit";

      /* INLINE EDIT FORM */

      const editForm = document.createElement("form");
      editForm.className = "listing-edit-form";
      editForm.hidden = true;
      editForm.style.display = "none";
      editForm.style.marginTop = "16px";
      editForm.style.padding = "16px";
      editForm.style.border = "1px solid #dce5df";
      editForm.style.borderRadius = "14px";
      editForm.style.background = "#f7faf8";
      editForm.style.boxSizing = "border-box";

      const editHeading = document.createElement("h4");
      editHeading.textContent = "Edit listing";
      editHeading.style.marginTop = "0";
      editForm.appendChild(editHeading);

      const editTitle = accountCreateEditField(
        editForm, listing, "Listing title", "title", listing.title
      );

      const editDescription = accountCreateEditField(
        editForm, listing, "Description", "description",
        listing.description, "textarea"
      );

      const editLocation = accountCreateEditField(
        editForm, listing, "Location", "location", listing.location
      );

      const editPrice = accountCreateEditField(
        editForm, listing, "Price (₹)", "price",
        listing.price ?? "", "number"
      );

      const editPriceUnit = document.createElement("select");
      editPriceUnit.name = "price_unit";
      editPriceUnit.style.width = "100%";
      editPriceUnit.style.boxSizing = "border-box";
      editPriceUnit.style.padding = "11px";
      editPriceUnit.style.border = "1px solid #d5ddd8";
      editPriceUnit.style.borderRadius = "9px";
      editPriceUnit.style.background = "#fff";
      editPriceUnit.style.marginBottom = "14px";

      [
        ["fixed", "Fixed price"],
        ["per_item", "Per item"],
        ["per_hour", "Per hour"],
        ["per_day", "Per day"],
        ["per_month", "Per month"],
        ["per_trip", "Per trip"]
      ].forEach(([value, labelText]) => {
        const option = document.createElement("option");
        option.value = value;
        option.textContent = labelText;
        editPriceUnit.appendChild(option);
      });

      editPriceUnit.value = listing.price_unit || "fixed";

      const unitLabel = document.createElement("label");
      unitLabel.textContent = "Price charged";
      unitLabel.style.display = "block";
      unitLabel.style.fontWeight = "600";
      unitLabel.style.marginBottom = "6px";

      editForm.append(unitLabel, editPriceUnit);

      const editActions = document.createElement("div");
      editActions.style.display = "flex";
      editActions.style.flexWrap = "wrap";
      editActions.style.gap = "8px";

      const saveButton = document.createElement("button");
      saveButton.type = "submit";
      saveButton.textContent = "Save changes";

      const cancelButton = document.createElement("button");
      cancelButton.type = "button";
      cancelButton.textContent = "Cancel";
      cancelButton.className = "secondary-button";

      editActions.append(saveButton, cancelButton);
      editForm.appendChild(editActions);

      editButton.addEventListener("click", () => {
        editForm.hidden = false;
        editForm.style.display = "block";
        editButton.hidden = true;
        editTitle.focus();
      });

      cancelButton.addEventListener("click", () => {
        editForm.hidden = true;
        editForm.style.display = "none";
        editButton.hidden = false;
      });

      editForm.addEventListener("submit", async event => {
        event.preventDefault();

        if (!currentUser || currentUser.id !== userId) {
          accountMessage(
            "myListingsMessage",
            "You can only edit your own listings.",
            true
          );
          return;
        }

        const title = editTitle.value.trim();
        const description = editDescription.value.trim();
        const location = editLocation.value.trim();
        const priceText = editPrice.value.trim();

        if (!title || !description || !location) {
          accountMessage(
            "myListingsMessage",
            "Title, description and location are required.",
            true
          );
          return;
        }

        let newPrice = null;

        if (priceText !== "") {
          newPrice = Number(priceText);

          if (!Number.isFinite(newPrice) || newPrice < 0) {
            accountMessage(
              "myListingsMessage",
              "Enter a valid non-negative price.",
              true
            );
            return;
          }
        }

        accountSetLoading(saveButton, true, "Saving…", "Save changes");

        try {
          const { data: updated, error: updateError } =
            await window.supabaseClient
              .from("listings")
              .update({
                title,
                description,
                location,
                price: newPrice,
                price_unit: editPriceUnit.value
              })
              .eq("id", listing.id)
              .eq("owner_id", currentUser.id)
              .select("id");

          if (updateError) throw updateError;

          if (!updated || !updated.length) {
            throw new Error(
              "Listing was not updated. Check your permissions."
            );
          }

          accountMessage("myListingsMessage", "Listing updated successfully.");

          await loadMyListings(userId);

          if (typeof loadTrendingListings === "function") {
            await loadTrendingListings();
          }
        } catch (error) {
          console.error("Listing update failed:", error);

          accountMessage(
            "myListingsMessage",
            "Unable to update listing: " +
              (error.message || String(error)),
            true
          );
        } finally {
          accountSetLoading(saveButton, false, "Saving…", "Save changes");
        }
      });

      /* ACTIVATE / DEACTIVATE */

      const toggleButton = document.createElement("button");
      toggleButton.type = "button";
      toggleButton.textContent = isAvailable ? "Deactivate" : "Activate";
      toggleButton.className = "secondary-button";

      toggleButton.addEventListener("click", async () => {
        if (!currentUser || currentUser.id !== userId) {
          accountMessage(
            "myListingsMessage",
            "You can only manage your own listings.",
            true
          );
          return;
        }

        const nextAvailability = isAvailable ? "unavailable" : "available";

        accountSetLoading(toggleButton, true, "Updating…",
          isAvailable ? "Deactivate" : "Activate");

        try {
          const { data: updated, error: updateError } =
            await window.supabaseClient
              .from("listings")
              .update({ availability_status: nextAvailability })
              .eq("id", listing.id)
              .eq("owner_id", currentUser.id)
              .select("id");

          if (updateError) throw updateError;

          if (!updated || !updated.length) {
            throw new Error("Listing was not updated. Check your permissions.");
          }

          accountMessage(
            "myListingsMessage",
            nextAvailability === "available"
              ? "Listing activated."
              : "Listing deactivated."
          );

          await loadMyListings(userId);

          if (typeof loadTrendingListings === "function") {
            await loadTrendingListings();
          }
        } catch (error) {
          accountMessage(
            "myListingsMessage",
            "Unable to change availability: " +
              (error.message || String(error)),
            true
          );

          toggleButton.disabled = false;
          toggleButton.textContent = isAvailable ? "Deactivate" : "Activate";
        }
      });

      /* DELETE LISTING */

      const deleteButton = document.createElement("button");
      deleteButton.type = "button";
      deleteButton.textContent = "Delete";
      deleteButton.className = "secondary-button";

      deleteButton.addEventListener("click", async () => {
        if (!currentUser || currentUser.id !== userId) {
          accountMessage(
            "myListingsMessage",
            "You can only manage your own listings.",
            true
          );
          return;
        }

        if (!window.confirm(
          'Permanently delete "' + (listing.title || "this listing") + '"?'
        )) return;

        accountSetLoading(deleteButton, true, "Deleting…", "Delete");

        try {
          const { data: deleted, error: deleteError } =
            await window.supabaseClient
              .from("listings")
              .delete()
              .eq("id", listing.id)
              .eq("owner_id", currentUser.id)
              .select("id");

          if (deleteError) throw deleteError;

          if (!deleted || !deleted.length) {
            throw new Error("Listing was not deleted. Check your permissions.");
          }

          accountMessage("myListingsMessage", "Listing deleted successfully.");

          await loadMyListings(userId);

          if (typeof loadTrendingListings === "function") {
            await loadTrendingListings();
          }
        } catch (error) {
          accountMessage(
            "myListingsMessage",
            "Unable to delete listing: " +
              (error.message || String(error)),
            true
          );

          accountSetLoading(deleteButton, false, "Deleting…", "Delete");
        }
      });

      actions.append(editButton, toggleButton, deleteButton);
      card.append(actions, editForm);
      container.appendChild(card);
    });

    accountMessage("myListingsMessage", "Showing " + data.length + " listing(s).");
  } catch (error) {
    console.error("Loading provider listings failed:", error);

    container.replaceChildren();

    const message = document.createElement("div");
    message.className = "empty-state";
    message.textContent = "Unable to load your listings.";
    container.appendChild(message);

    accountMessage(
      "myListingsMessage",
      "Unable to load listings: " + (error.message || String(error)),
      true
    );
  }
}

/* ---------- ACCOUNT REFRESH ---------- */

async function refreshAccount() {
  if (authRequestInProgress) return;

  authRequestInProgress = true;

  try {
    const client = window.supabaseClient;
    if (!client) throw new Error("Supabase client is not initialized.");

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
        throw new Error("Your account profile could not be created: " +
          insertError.message);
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
        roleDisplay.textContent = "ADMIN ACCOUNT · " + (currentUser.email || "");
      }
      return;
    }

    await loadMyApplicationStatus(currentUser.id);
  } catch (error) {
    console.error("Account refresh failed:", error);

    accountMessage(
      "accountMessage",
      "Unable to load account details: " + (error.message || String(error)),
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

    if (!data || !data.length) {
      applicationArea?.classList.remove("hidden");
      dashboard?.classList.add("hidden");

      if (roleDisplay) {
        roleDisplay.textContent = "CUSTOMER ACCOUNT · " +
          (currentUser?.email || "");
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
        roleDisplay.textContent = "APPROVED BUSINESS · " +
          (currentUser?.email || "");
      }

      statusElement?.classList.add("approved");
      accountMessage(
        "applicationStatus",
        "Approved: " + application.business_name +
          ". You can publish and manage listings."
      );

      await populateListingCategories();
      await loadMyListings(userId);

      const phoneInput = accountElement("listingPhone");
      if (phoneInput && !phoneInput.value) {
        phoneInput.value = currentProfile?.phone ||
          currentUser?.user_metadata?.phone || "";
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
        ". Your business must be approved before publishing listings."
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

/* ---------- UNIVERSAL LISTING FIELDS ---------- */

const listingTypeSelect = accountElement("listingType");
const listingDynamicFields = accountElement("listingDynamicFields");

function renderListingTypeFields() {
  if (!listingTypeSelect || !listingDynamicFields) return;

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

  (fields[listingTypeSelect.value] || []).forEach(([name, labelText, inputType]) => {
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

    if (inputType === "number") input.min = "0";

    wrapper.append(label, input);
    listingDynamicFields.appendChild(wrapper);
  });

  const wrapper = document.createElement("div");
  wrapper.className = "form-field";

  const label = document.createElement("label");
  label.htmlFor = "listingPriceUnit";
  label.textContent = "Price charged";

  const select = document.createElement("select");
  select.id = "listingPriceUnit";
  select.name = "price_unit";

  [
    ["fixed", "Fixed price"],
    ["per_item", "Per item"],
    ["per_hour", "Per hour"],
    ["per_day", "Per day"],
    ["per_month", "Per month"],
    ["per_trip", "Per trip"]
  ].forEach(([value, text]) => {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = text;
    select.appendChild(option);
  });

  wrapper.append(label, select);
  listingDynamicFields.appendChild(wrapper);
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
      accountMessage("accountMessage",
        "Please log in before submitting an application.", true);
      return;
    }

    const businessName = accountElement("businessName").value.trim();
    const phone = accountElement("businessPhone").value.trim();
    const categoryId = accountElement("providerCategory").value;
    const location = accountElement("businessLocation").value.trim();
    const description = accountElement("businessDescription").value.trim();
    const button = accountElement("applyProviderButton");

    if (!businessName || !phone || !categoryId || !location || !description) {
      accountMessage("accountMessage",
        "Please complete all business application fields.", true);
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
        accountMessage("accountMessage",
          "You already have an application awaiting review.");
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

      accountMessage("accountMessage",
        "Business application submitted. You can publish listings after approval.");

      providerApplicationForm.reset();
      await loadMyApplicationStatus(currentUser.id);
    } catch (error) {
      console.error("Business application submission failed:", error);
      accountMessage("accountMessage",
        "Application submission failed: " + (error.message || String(error)),
        true);
    } finally {
      accountSetLoading(button, false, "Submitting…", "Submit application");
    }
  });
}

/* ---------- PUBLISH UNIVERSAL LISTING ---------- */

const listingForm = accountElement("listingForm");

if (listingForm) {
  listingForm.addEventListener("submit", async event => {
    event.preventDefault();

    if (!currentUser) {
      accountMessage("listingFormMessage",
        "Please log in to publish a listing.", true);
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
      accountMessage("listingFormMessage",
        "Please complete the title, category, description and location.", true);
      return;
    }

    let price = null;

    if (priceText !== "") {
      price = Number(priceText);

      if (!Number.isFinite(price) || price < 0) {
        accountMessage("listingFormMessage",
          "Enter a valid non-negative price.", true);
        return;
      }
    }

    accountSetLoading(button, true, "Publishing…", "Publish listing");

    try {
      const client = window.supabaseClient;

      const { data: applications, error: applicationError } = await client
        .from("provider_applications")
        .select("id")
        .eq("user_id", currentUser.id)
        .eq("status", "approved")
        .limit(1);

      if (applicationError) throw applicationError;

      if (!applications || !applications.length) {
        throw new Error(
          "Your business must be approved before publishing listings."
        );
      }

      const listingType = listingTypeSelect?.value || "service";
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
        quantity:
          listingType === "product" && details.quantity !== undefined
            ? details.quantity
            : null
      };

      const { error: insertError } = await client
        .from("listings")
        .insert(listing);

      if (insertError) throw insertError;

      listingForm.reset();
      if (listingTypeSelect) renderListingTypeFields();

      const phoneInput = accountElement("listingPhone");
      if (phoneInput) {
        phoneInput.value = currentProfile?.phone ||
          currentUser?.user_metadata?.phone || "";
      }

      accountMessage("listingFormMessage",
        "Listing published successfully! It is now active.");

      await loadMyListings(currentUser.id);

      if (typeof loadTrendingListings === "function") {
        await loadTrendingListings();
      }
    } catch (error) {
      console.error("Listing publishing failed:", error);
      accountMessage("listingFormMessage",
        "Unable to publish listing: " + (error.message || String(error)), true);
    } finally {
      accountSetLoading(button, false, "Publishing…", "Publish listing");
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
      accountMessage("accountMessage",
        "Unable to log out: " + (error.message || String(error)), true);
      accountSetLoading(logoutButton, false, "Logging out…", "Log out");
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
    if ([
      "SIGNED_IN",
      "SIGNED_OUT",
      "USER_UPDATED",
      "INITIAL_SESSION",
      "TOKEN_REFRESHED"
    ].includes(event)) {
      Promise.resolve().then(() => refreshAccount());
    }
  });
}

/* ---------- STARTUP ---------- */

refreshAccount();
