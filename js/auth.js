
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

  if (loading && button.dataset.originalText === undefined) {
    button.dataset.originalText = normalText || button.textContent;
  }

  button.disabled = loading;
  button.textContent = loading
    ? loadingText
    : (button.dataset.originalText || normalText || button.textContent);

  if (!loading) {
    delete button.dataset.originalText;
  }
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

function accountCreateElement(tag, text, className) {
  const element = document.createElement(tag);

  if (text !== undefined && text !== null) {
    element.textContent = String(text);
  }

  if (className) element.className = className;

  return element;
}

/* ---------- CATEGORY SELECTORS ---------- */

async function populateListingCategories() {
  const select = accountElement("listingCategory");
  if (!select) return;

  if (!Array.isArray(allCategories) || !allCategories.length) {
    if (typeof loadCategories === "function") {
      await loadCategories();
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

/* ---------- EDIT FORM FIELD HELPER ---------- */

function accountCreateEditField(
  form,
  listing,
  labelText,
  name,
  value,
  type = "text"
) {
  const wrapper = document.createElement("div");
  wrapper.className = "form-field";
  wrapper.style.marginBottom = "14px";

  const label = document.createElement("label");
  label.htmlFor = "edit_" + listing.id + "_" + name;
  label.textContent = labelText;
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

function accountCreateSelect(
  form,
  listing,
  labelText,
  name,
  options,
  selectedValue
) {
  const wrapper = document.createElement("div");
  wrapper.className = "form-field";
  wrapper.style.marginBottom = "14px";

  const label = document.createElement("label");
  label.htmlFor = "edit_" + listing.id + "_" + name;
  label.textContent = labelText;
  label.style.display = "block";
  label.style.marginBottom = "6px";
  label.style.fontWeight = "600";

  const select = document.createElement("select");
  select.id = label.htmlFor;
  select.name = name;
  select.style.width = "100%";
  select.style.boxSizing = "border-box";
  select.style.padding = "11px 12px";
  select.style.border = "1px solid #d5ddd8";
  select.style.borderRadius = "9px";
  select.style.background = "#fff";
  select.style.color = "#1f2937";
  select.style.font = "inherit";

  options.forEach(([value, labelText]) => {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = labelText;
    select.appendChild(option);
  });

  const selected = String(selectedValue ?? "");

  if (
    selected &&
    !Array.from(select.options).some(option => option.value === selected)
  ) {
    const option = document.createElement("option");
    option.value = selected;
    option.textContent = accountEscapeStatus(selected) + " (existing)";
    select.appendChild(option);
  }

  select.value = selected || options[0]?.[0] || "";

  wrapper.append(label, select);
  form.appendChild(wrapper);

  return select;
}

/* ---------- LISTING TYPES ---------- */

function accountListingTypeLabel(type) {
  const labels = {
    service: "Service",
    product: "Product / Shop item",
    vehicle: "Vehicle / Cab",
    transport: "Transport",
    property: "Property rental",
    rental: "Rental",
    job: "Job / Work opportunity",
    other: "Other"
  };

  return labels[type] || accountEscapeStatus(type || "service");
}

function accountAvailabilityLabel(value) {
  const labels = {
    available: "Available",
    unavailable: "Unavailable",
    busy: "Busy",
    booked: "Booked",
    sold: "Sold",
    out_of_stock: "Out of stock"
  };

  return labels[value] || accountEscapeStatus(value || "available");
}

function accountPriceUnitLabel(value) {
  const labels = {
    fixed: "Fixed price",
    per_item: "Per item",
    per_hour: "Per hour",
    per_day: "Per day",
    per_month: "Per month",
    per_trip: "Per trip"
  };

  return labels[value] || accountEscapeStatus(value || "fixed");
}

const ACCOUNT_LISTING_TYPE_OPTIONS = [
  ["service", "Service"],
  ["product", "Product / Shop item"],
  ["vehicle", "Vehicle / Cab"],
  ["transport", "Transport"],
  ["property", "Property rental"],
  ["rental", "Item rental"],
  ["job", "Job / Work opportunity"],
  ["other", "Other"]
];

const ACCOUNT_PRICE_UNIT_OPTIONS = [
  ["fixed", "Fixed price"],
  ["per_item", "Per item"],
  ["per_hour", "Per hour"],
  ["per_day", "Per day"],
  ["per_month", "Per month"],
  ["per_trip", "Per trip"]
];

const ACCOUNT_AVAILABILITY_OPTIONS = [
  ["available", "Available"],
  ["unavailable", "Unavailable"],
  ["busy", "Busy"],
  ["booked", "Booked"],
  ["sold", "Sold"],
  ["out_of_stock", "Out of stock"]
];

/* ---------- LOAD AND MANAGE MY LISTINGS ---------- */

async function loadMyListings(userId) {
  const container = accountElement("myListings");
  if (!container) return;

  container.replaceChildren();

  try {
    const client = window.supabaseClient;

    if (!client) {
      throw new Error("Supabase client is not initialized.");
    }

    const { data, error } = await client
      .from("listings")
      .select(
        "id, title, description, price, location, status, listing_type, details, price_unit, availability_status, quantity, category_id, created_at"
      )
      .eq("owner_id", userId)
      .order("created_at", { ascending: false });

    if (error) throw error;

    if (!data || data.length === 0) {
      const empty = accountCreateElement(
        "div",
        "You haven't published any listings yet.",
        "empty-state"
      );

      container.appendChild(empty);
      accountMessage("myListingsMessage", "");
      return;
    }

    data.forEach(listing => {
      const card = document.createElement("article");
      card.className = "dashboard-listing-card";
      card.dataset.listingId = listing.id;

      const heading = accountCreateElement(
        "h4",
        listing.title || "Untitled listing"
      );
      card.appendChild(heading);

      const type = accountCreateElement(
        "p",
        "Type: " + accountListingTypeLabel(listing.listing_type)
      );
      card.appendChild(type);

      card.appendChild(
        accountCreateElement(
          "p",
          listing.description || "No description."
        )
      );

      card.appendChild(
        accountCreateElement(
          "p",
          "Location: " + (listing.location || "Not specified")
        )
      );

      let priceText = "Price: " + accountFormatPrice(listing.price);

      if (listing.price_unit) {
        priceText += " · " + accountPriceUnitLabel(listing.price_unit);
      }

      card.appendChild(accountCreateElement("p", priceText));

      card.appendChild(
        accountCreateElement(
          "p",
          "Publication status: " +
            accountEscapeStatus(listing.status || "pending")
        )
      );

      const currentAvailability = listing.availability_status || "available";

      const availability = accountCreateElement(
        "p",
        "Availability: " + accountAvailabilityLabel(currentAvailability),
        "listing-availability"
      );

      if (currentAvailability !== "available") {
        availability.classList.add("unavailable");
      }

      card.appendChild(availability);

      const details =
        listing.details &&
        typeof listing.details === "object" &&
        !Array.isArray(listing.details)
          ? listing.details
          : {};

      Object.entries(details).forEach(([key, value]) => {
        if (
          value === null ||
          value === undefined ||
          value === ""
        ) {
          return;
        }

        // Quantity is shown separately to avoid duplicate stock information.
        if (
          key === "quantity" &&
          listing.quantity !== null &&
          listing.quantity !== undefined
        ) {
          return;
        }

        const detailValue =
          typeof value === "object"
            ? JSON.stringify(value)
            : String(value);

        card.appendChild(
          accountCreateElement(
            "p",
            accountEscapeStatus(key) + ": " + detailValue
          )
        );
      });

      if (
        listing.listing_type === "product" &&
        listing.quantity !== null &&
        listing.quantity !== undefined
      ) {
        card.appendChild(
          accountCreateElement(
            "p",
            "Stock quantity: " + listing.quantity
          )
        );
      }

      const actions = document.createElement("div");
      actions.className = "listing-actions";
      actions.style.display = "flex";
      actions.style.flexWrap = "wrap";
      actions.style.gap = "8px";
      actions.style.marginTop = "12px";

      const editButton = accountCreateElement("button", "Edit listing");
      editButton.type = "button";

      const toggleButton = accountCreateElement(
        "button",
        currentAvailability === "available" ? "Deactivate" : "Activate",
        "secondary-button"
      );
      toggleButton.type = "button";

      const deleteButton = accountCreateElement(
        "button",
        "Delete listing",
        "secondary-button"
      );
      deleteButton.type = "button";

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

      const editHeading = accountCreateElement("h4", "Edit listing");
      editHeading.style.marginTop = "0";
      editForm.appendChild(editHeading);

      const editTitle = accountCreateEditField(
        editForm,
        listing,
        "Listing title",
        "title",
        listing.title || ""
      );

      const editDescription = accountCreateEditField(
        editForm,
        listing,
        "Description",
        "description",
        listing.description || "",
        "textarea"
      );

      const editLocation = accountCreateEditField(
        editForm,
        listing,
        "Location",
        "location",
        listing.location || ""
      );

      const editPrice = accountCreateEditField(
        editForm,
        listing,
        "Price (₹)",
        "price",
        listing.price ?? "",
        "number"
      );

      editPrice.min = "0";
      editPrice.step = "any";

      const editType = accountCreateSelect(
        editForm,
        listing,
        "Listing type",
        "listing_type",
        ACCOUNT_LISTING_TYPE_OPTIONS,
        listing.listing_type || "service"
      );

      const editPriceUnit = accountCreateSelect(
        editForm,
        listing,
        "Price charged",
        "price_unit",
        ACCOUNT_PRICE_UNIT_OPTIONS,
        listing.price_unit || "fixed"
      );

      const editAvailability = accountCreateSelect(
        editForm,
        listing,
        "Availability",
        "availability_status",
        ACCOUNT_AVAILABILITY_OPTIONS,
        currentAvailability
      );

      const editQuantity = accountCreateEditField(
        editForm,
        listing,
        "Stock quantity (optional)",
        "quantity",
        listing.quantity ?? "",
        "number"
      );

      editQuantity.min = "0";
      editQuantity.step = "1";

      const quantityHelp = accountCreateElement(
        "small",
        "For products, enter the available stock. Leave blank if not applicable."
      );
      quantityHelp.style.display = "block";
      quantityHelp.style.marginTop = "-8px";
      quantityHelp.style.marginBottom = "14px";
      editForm.appendChild(quantityHelp);

      // Preserve existing details and let providers edit their values.
      const detailsHeading = accountCreateElement("h4", "Additional details");
      detailsHeading.style.marginBottom = "8px";
      editForm.appendChild(detailsHeading);
      
      /* ---------- EDIT LISTING PHOTOS ---------- */

      const originalImages = Array.isArray(details.images)
        ? details.images.filter(image => image && image.url)
        : [];

      let retainedImages = [...originalImages];
      let editImagePicker = null;

      const photoSection = document.createElement("div");
      photoSection.className = "listing-edit-photos";

      const photoHeading = accountCreateElement(
        "h4",
        "Manage listing photos"
      );
      photoSection.appendChild(photoHeading);

      const existingPhotos = document.createElement("div");
      existingPhotos.className = "listing-image-previews";

      function renderExistingPhotos() {
        existingPhotos.replaceChildren();

        if (!retainedImages.length) {
          existingPhotos.appendChild(
            accountCreateElement("p", "No existing photos.")
          );
          return;
        }

        retainedImages.forEach((photo, index) => {
          const photoCard = document.createElement("div");
          photoCard.className = "listing-image-preview";

          const image = document.createElement("img");
          image.src = photo.url;
          image.alt = (listing.title || "Listing") + " photo";
          image.loading = "lazy";

          const removeButton = accountCreateElement(
            "button",
            "Remove photo",
            "secondary-button"
          );
          removeButton.type = "button";

          removeButton.addEventListener("click", () => {
            retainedImages.splice(index, 1);
            renderExistingPhotos();
          });

          photoCard.append(image, removeButton);
          existingPhotos.appendChild(photoCard);
        });
      }

      renderExistingPhotos();
      photoSection.appendChild(existingPhotos);

      const newPhotoContainer = document.createElement("div");
      newPhotoContainer.className = "listing-edit-new-photos";
      photoSection.appendChild(newPhotoContainer);

      if (window.MadanListingImages) {
        editImagePicker = window.MadanListingImages.createPicker(
          newPhotoContainer
        );
      }

      editForm.appendChild(photoSection);

      const detailsInputs = new Map();

      Object.entries(details).forEach(([key, value]) => {
        if (
          key === "quantity" ||
          value === null ||
          value === undefined ||
          typeof value === "object"
        ) {
          return;
        }

        const field = accountCreateEditField(
          editForm,
          listing,
          accountEscapeStatus(key),
          "detail_" + key,
          value
        );

        detailsInputs.set(key, field);
      });

      // Add fields commonly needed by each listing type.
      const typeSpecificFields = {
        vehicle: [
          ["vehicle_type", "Vehicle type"],
          ["capacity", "Passenger capacity"]
        ],
        transport: [
          ["vehicle_type", "Vehicle type"],
          ["capacity", "Passenger capacity"]
        ],
        property: [
          ["property_type", "Property type"],
          ["bedrooms", "Number of bedrooms"],
          ["facilities", "Facilities"]
        ],
        rental: [
          ["item_condition", "Item condition"],
          ["deposit", "Security deposit (₹)"]
        ],
        job: [
          ["work_type", "Type of work"],
          ["experience", "Experience required"]
        ],
        product: [
          ["condition", "Product condition"]
        ]
      };

      const existingTypeFields = typeSpecificFields[listing.listing_type] || [];

      existingTypeFields.forEach(([key, label]) => {
        if (detailsInputs.has(key)) return;

        const field = accountCreateEditField(
          editForm,
          listing,
          label,
          "detail_" + key,
          details[key] ?? ""
        );

        detailsInputs.set(key, field);
      });

      // Display optional fields relevant to the newly selected type.
      const syncTypeFields = () => {
        const wanted = typeSpecificFields[editType.value] || [];

        wanted.forEach(([key, label]) => {
          if (detailsInputs.has(key)) return;

          const field = accountCreateEditField(
            editForm,
            listing,
            label,
            "detail_" + key,
            details[key] ?? ""
          );

          detailsInputs.set(key, field);
        });
      };

      editType.addEventListener("change", syncTypeFields);

      const editActions = document.createElement("div");
      editActions.style.display = "flex";
      editActions.style.flexWrap = "wrap";
      editActions.style.gap = "8px";

      const saveButton = accountCreateElement("button", "Save changes");
      saveButton.type = "submit";

      const cancelButton = accountCreateElement(
        "button",
        "Cancel",
        "secondary-button"
      );
      cancelButton.type = "button";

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

        if (saveButton.disabled) return;

        const title = editTitle.value.trim();
        const description = editDescription.value.trim();
        const location = editLocation.value.trim();
        const priceText = editPrice.value.trim();
        const quantityText = editQuantity.value.trim();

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

        let newQuantity = null;

        if (quantityText !== "") {
          newQuantity = Number(quantityText);

          if (
            !Number.isInteger(newQuantity) ||
            newQuantity < 0
          ) {
            accountMessage(
              "myListingsMessage",
              "Stock quantity must be a non-negative whole number.",
              true
            );
            return;
          }
        }

        const newDetails = { ...details };

        detailsInputs.forEach((input, key) => {
          const value = input.value.trim();

          if (value === "") {
            delete newDetails[key];
          } else if (
            input.type === "number" &&
            Number.isFinite(Number(value))
          ) {
            newDetails[key] = Number(value);
          } else {
            newDetails[key] = value;
          }
        });

        if (editType.value === "product" && newQuantity !== null) {
          newDetails.quantity = newQuantity;
        } else {
          delete newDetails.quantity;
        }

        
        // Prepare photo removals before saving.
        const removedPhotoPaths = originalImages
          .filter(photo =>
            photo.path &&
            !retainedImages.some(item => item.path === photo.path)
          )
          .map(photo => photo.path);

        accountSetLoading(
          saveButton,
          true,
          "Saving…",
          "Save changes"
        );


        try {
          const { data: updated, error: updateError } =
            await client
              .from("listings")
              .update({
                title,
                description,
                location,
                price: newPrice,
                listing_type: editType.value,
                price_unit: editPriceUnit.value,
                availability_status: editAvailability.value,
                quantity: editType.value === "product"
                  ? newQuantity
                  : null,
                details: newDetails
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

          accountMessage(
            "myListingsMessage",
            "Listing updated successfully."
          );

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
          accountSetLoading(
            saveButton,
            false,
            "Saving…",
            "Save changes"
          );
        }
      });

      toggleButton.addEventListener("click", async () => {
        if (!currentUser || currentUser.id !== userId) {
          accountMessage(
            "myListingsMessage",
            "You can only manage your own listings.",
            true
          );
          return;
        }

        if (toggleButton.disabled) return;

        const wasAvailable =
          (listing.availability_status || "available") === "available";

        const nextAvailability = wasAvailable
          ? "unavailable"
          : "available";

        accountSetLoading(
          toggleButton,
          true,
          "Updating…",
          wasAvailable ? "Deactivate" : "Activate"
        );

        try {
          const { data: updated, error: updateError } =
            await client
              .from("listings")
              .update({
                availability_status: nextAvailability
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
          console.error("Availability update failed:", error);

          accountMessage(
            "myListingsMessage",
            "Unable to change availability: " +
              (error.message || String(error)),
            true
          );

          accountSetLoading(
            toggleButton,
            false,
            "Updating…",
            wasAvailable ? "Deactivate" : "Activate"
          );
        }
      });

      deleteButton.addEventListener("click", async () => {
        if (!currentUser || currentUser.id !== userId) {
          accountMessage(
            "myListingsMessage",
            "You can only manage your own listings.",
            true
          );
          return;
        }

        if (deleteButton.disabled) return;

        if (!window.confirm(
          'Permanently delete "' +
          (listing.title || "this listing") +
          '"? This cannot be undone.'
        )) {
          return;
        }

        accountSetLoading(
          deleteButton,
          true,
          "Deleting…",
          "Delete listing"
        );

        try {
          const { data: deleted, error: deleteError } =
            await client
              .from("listings")
              .delete()
              .eq("id", listing.id)
              .eq("owner_id", currentUser.id)
              .select("id");

          if (deleteError) throw deleteError;

          if (!deleted || !deleted.length) {
            throw new Error(
              "Listing was not deleted. Check your permissions."
            );
          }

          accountMessage(
            "myListingsMessage",
            "Listing deleted successfully."
          );

          await loadMyListings(userId);

          if (typeof loadTrendingListings === "function") {
            await loadTrendingListings();
          }
        } catch (error) {
          console.error("Listing deletion failed:", error);

          accountMessage(
            "myListingsMessage",
            "Unable to delete listing: " +
              (error.message || String(error)),
            true
          );

          accountSetLoading(
            deleteButton,
            false,
            "Deleting…",
            "Delete listing"
          );
        }
      });

      actions.append(editButton, toggleButton, deleteButton);
      card.append(actions, editForm);
      container.appendChild(card);
    });

    accountMessage(
      "myListingsMessage",
      "Showing " + data.length + " listing(s)."
    );
  } catch (error) {
    console.error("Loading provider listings failed:", error);

    container.replaceChildren();

    container.appendChild(
      accountCreateElement(
        "div",
        "Unable to load your listings.",
        "empty-state"
      )
    );

    accountMessage(
      "myListingsMessage",
      "Unable to load listings: " +
        (error.message || String(error)),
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

    if (!currentProfile) {
      const metadata = currentUser.user_metadata || {};

      const newProfile = {
        id: currentUser.id,
        full_name: metadata.full_name || "",
        phone: metadata.phone || "",
        role: "customer"
      };

      const {
        data: insertedProfile,
        error: insertError
      } = await client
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

    if (!data || !data.length) {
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
          ". You can publish and manage listings."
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
      ["brand", "Brand name", "text"],
      ["model", "Model / variant", "text"],
      ["quantity", "Stock quantity", "number"],
      ["condition", "Product condition", "text"],
      ["original_price", "Original / MRP price (₹)", "number"],
      ["warranty", "Warranty information", "text"],
      ["highlights", "Key features (one per line)", "textarea"],
      ["specifications", "Product specifications (one per line)", "textarea"]
    ],
    vehicle: [
      ["vehicle_type", "Vehicle type", "text"],
      ["capacity", "Passenger capacity", "number"]
    ],
    transport: [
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
    ],
    other: []
  };

  listingDynamicFields.replaceChildren();

  (fields[listingTypeSelect.value] || []).forEach(
    ([name, labelText, inputType]) => {
      const wrapper = document.createElement("div");
      wrapper.className = "form-field";

      const label = document.createElement("label");
      label.htmlFor = "detail_" + name;
      label.textContent = labelText;

      const input = document.createElement(
        inputType === "textarea" ? "textarea" : "input"
      );

      input.id = "detail_" + name;
      input.name = name;

      if (inputType !== "textarea") {
        input.type = inputType;
      } else {
        input.rows = 3;
      }

      input.dataset.listingDetail = name;
      input.placeholder = labelText;

      if (inputType === "number") {
        input.min = "0";
        input.step = "any";
      }

      wrapper.append(label, input);
      listingDynamicFields.appendChild(wrapper);
    }
  );

  const wrapper = document.createElement("div");
  wrapper.className = "form-field";

  const label = document.createElement("label");
  label.htmlFor = "listingPriceUnit";
  label.textContent = "Price charged";

  const select = document.createElement("select");
  select.id = "listingPriceUnit";
  select.name = "price_unit";

  ACCOUNT_PRICE_UNIT_OPTIONS.forEach(([value, labelText]) => {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = labelText;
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
      accountMessage(
        "accountMessage",
        "Please log in before submitting an application.",
        true
      );
      return;
    }

    const businessName =
      accountElement("businessName")?.value.trim() || "";
    const phone =
      accountElement("businessPhone")?.value.trim() || "";
    const categoryId =
      accountElement("providerCategory")?.value || "";
    const location =
      accountElement("businessLocation")?.value.trim() || "";
    const description =
      accountElement("businessDescription")?.value.trim() || "";
    const button = accountElement("applyProviderButton");

    if (!businessName || !phone || !categoryId || !location || !description) {
      accountMessage(
        "accountMessage",
        "Please complete all business application fields.",
        true
      );
      return;
    }

    accountSetLoading(
      button,
      true,
      "Submitting…",
      "Submit application"
    );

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
        "Business application submitted. You can publish listings after approval."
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

/* ---------- PUBLISH UNIVERSAL LISTING ---------- */

const listingForm = accountElement("listingForm");

/* ---------- LISTING PHOTO PICKER ---------- */

let listingImagePicker = null;

if (listingForm && window.MadanListingImages) {
  const imageContainer = document.createElement("div");
  imageContainer.id = "listingImagePickerContainer";

  const publishButton = accountElement("publishListingButton");
  const buttonWrapper = publishButton?.parentElement;

  if (buttonWrapper && listingForm.contains(buttonWrapper)) {
    listingForm.insertBefore(imageContainer, buttonWrapper);
  } else {
    listingForm.appendChild(imageContainer);
  }

  listingImagePicker = window.MadanListingImages.createPicker(
    imageContainer
  );
}

if (listingForm) {
  listingForm.addEventListener("submit", async event => {
    event.preventDefault();

    if (!currentUser) {
      accountMessage(
        "listingFormMessage",
        "Please log in to publish a listing.",
        true
      );
      return;
    }

    const title =
      accountElement("listingTitle")?.value.trim() || "";
    const categoryId =
      accountElement("listingCategory")?.value || "";
    const description =
      accountElement("listingDescription")?.value.trim() || "";
    const priceText =
      accountElement("listingPrice")?.value.trim() || "";
    const phone =
      accountElement("listingPhone")?.value.trim() || "";
    const location =
      accountElement("listingLocation")?.value.trim() || "";
    const button = accountElement("publishListingButton");

    if (!title || !categoryId || !description || !location) {
      accountMessage(
        "listingFormMessage",
        "Please complete the title, category, description and location.",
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

    if (button?.disabled) return;

    accountSetLoading(
      button,
      true,
      "Publishing…",
      "Publish listing"
    );

    try {
      const client = window.supabaseClient;

      const { data: applications, error: applicationError } =
        await client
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
        const value = input.value.trim();

        if (value !== "") {
          details[input.dataset.listingDetail] =
            input.type === "number" ? Number(value) : value;
        }
      });

      const quantity =
        listingType === "product" &&
        details.quantity !== undefined
          ? details.quantity
          : null;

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
        price_unit:
          accountElement("listingPriceUnit")?.value || "fixed",
        availability_status: "available",
        quantity
      };

      
/* Create the listing first so uploaded photos have a listing ID. */

const { data: createdListing, error: insertError } = await client
  .from("listings")
  .insert(listing)
  .select("id")
  .single();

if (insertError) throw insertError;

let photoUploadWarning = "";

if (listingImagePicker && listingImagePicker.getFiles().length > 0) {
  try {
    const uploadedImages = await listingImagePicker.upload({
      client,
      userId: currentUser.id,
      listingId: createdListing.id
    });

    if (uploadedImages.length > 0) {
      const detailsWithImages = {
        ...details,
        images: uploadedImages.map(image => ({
          path: image.path,
          url: image.url
        }))
      };

      const { error: imageSaveError } = await client
        .from("listings")
        .update({ details: detailsWithImages })
        .eq("id", createdListing.id)
        .eq("owner_id", currentUser.id);

      if (imageSaveError) {
        // The listing exists even if saving image metadata fails.
        console.error("Saving listing image URLs failed:", imageSaveError);
        photoUploadWarning =
          " The listing was created, but its photo details could not be saved.";
      }
    }
  } catch (imageError) {
    console.error("Listing photo upload failed:", imageError);

    photoUploadWarning =
      " The listing was created, but some photos could not be uploaded.";
  }
}


      listingForm.reset();
if (listingImagePicker) {
  listingImagePicker.clear();
}
      if (listingTypeSelect) {
        renderListingTypeFields();
      }

      const phoneInput = accountElement("listingPhone");

      if (phoneInput) {
        phoneInput.value =
          currentProfile?.phone ||
          currentUser?.user_metadata?.phone ||
          "";
      }

      accountMessage(
  "listingFormMessage",
  "Listing published successfully! It is now active." +
    photoUploadWarning,
  Boolean(photoUploadWarning)
);

      await loadMyListings(currentUser.id);

      if (typeof loadTrendingListings === "function") {
        await loadTrendingListings();
      }
    } catch (error) {
      console.error("Listing publishing failed:", error);

      accountMessage(
        "listingFormMessage",
        "Unable to publish listing: " +
          (error.message || String(error)),
        true
      );
    } finally {
      accountSetLoading(
        button,
        false,
        "Publishing…",
        "Publish listing"
      );
    }
  });
}

/* ---------- LOG OUT ---------- */

const logoutButton = accountElement("logoutButton");

if (logoutButton) {
  logoutButton.addEventListener("click", async () => {
    if (logoutButton.disabled) return;

    accountSetLoading(
      logoutButton,
      true,
      "Logging out…",
      "Log out"
    );

    try {
      const { error } = await window.supabaseClient.auth.signOut();

      if (error) throw error;

      currentUser = null;
      currentProfile = null;

      accountElement("signedIn")?.classList.add("hidden");
      accountElement("signedOut")?.classList.remove("hidden");

      window.location.href = "./login.html";
    } catch (error) {
      console.error("Logout failed:", error);

      accountMessage(
        "accountMessage",
        "Unable to log out: " +
          (error.message || String(error)),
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

    window.scrollTo({
      top: 0,
      behavior: "smooth"
    });
  });
}

/* ---------- AUTH SESSION CHANGES ---------- */

if (window.supabaseClient) {
  window.supabaseClient.auth.onAuthStateChange(event => {
    if (
      [
        "SIGNED_IN",
        "SIGNED_OUT",
        "USER_UPDATED",
        "INITIAL_SESSION",
        "TOKEN_REFRESHED"
      ].includes(event)
    ) {
      Promise.resolve().then(() => refreshAccount());
    }
  });
}

/* ---------- STARTUP ---------- */

refreshAccount();
