
"use strict";

/* =====================================================
   MADAN 360 — LISTING IMAGE MODULE
   Handles image selection, previews and Supabase uploads
===================================================== */

(function () {
  const BUCKET = "listing-images";
  const MAX_IMAGES = 5;
  const MAX_FILE_SIZE = 5 * 1024 * 1024;

  const ALLOWED_TYPES = [
    "image/jpeg",
    "image/png",
    "image/webp"
  ];

  function createPicker(container, options = {}) {
    if (!container) {
      throw new Error("Image picker container was not found.");
    }

    container.replaceChildren();

    const wrapper = document.createElement("div");
    wrapper.className = "listing-image-uploader";

    const heading = document.createElement("h3");
    heading.textContent = "Listing photos";

    const help = document.createElement("p");
    help.textContent =
      "Choose up to 5 photos. JPG, PNG or WebP; maximum 5 MB each.";

    const input = document.createElement("input");
    input.type = "file";
    input.accept = ALLOWED_TYPES.join(",");
    input.multiple = true;
    input.setAttribute("aria-label", "Choose listing photos");

    const preview = document.createElement("div");
    preview.className = "listing-image-previews";

    const message = document.createElement("p");
    message.className = "listing-image-message";
    message.setAttribute("role", "status");

    const selectedFiles = [];
    const objectUrls = new Map();

    function showMessage(text, isError = false) {
      message.textContent = text;
      message.style.color = isError ? "#b42318" : "";
    }

    function renderPreviews() {
      preview.replaceChildren();

      selectedFiles.forEach((file, index) => {
        const card = document.createElement("div");
        card.className = "listing-image-preview";

        const image = document.createElement("img");
        image.src = objectUrls.get(file);
        image.alt = file.name;
        image.loading = "lazy";

        const remove = document.createElement("button");
        remove.type = "button";
        remove.textContent = "Remove";
        remove.setAttribute(
          "aria-label",
          "Remove " + file.name
        );

        remove.addEventListener("click", () => {
          selectedFiles.splice(index, 1);
          URL.revokeObjectURL(objectUrls.get(file));
          objectUrls.delete(file);
          renderPreviews();
          showMessage(
            selectedFiles.length + " photo(s) selected."
          );
        });

        card.append(image, remove);
        preview.appendChild(card);
      });
    }

    input.addEventListener("change", () => {
      const incoming = Array.from(input.files || []);
      const errors = [];

      for (const file of incoming) {
        if (selectedFiles.length >= MAX_IMAGES) {
          errors.push("You can select up to 5 photos.");
          break;
        }

        if (!ALLOWED_TYPES.includes(file.type)) {
          errors.push(file.name + ": unsupported image type.");
          continue;
        }

        if (file.size > MAX_FILE_SIZE) {
          errors.push(file.name + ": exceeds 5 MB.");
          continue;
        }

        if (
          selectedFiles.some(
            existing =>
              existing.name === file.name &&
              existing.size === file.size &&
              existing.lastModified === file.lastModified
          )
        ) {
          continue;
        }

        selectedFiles.push(file);
        objectUrls.set(file, URL.createObjectURL(file));
      }

      renderPreviews();
      showMessage(
        errors.length
          ? errors.join(" ")
          : selectedFiles.length + " photo(s) selected.",
        errors.length > 0
      );

      // Permit selecting the same file again after removal.
      input.value = "";
    });

    wrapper.append(heading, help, input, preview, message);
    container.appendChild(wrapper);

    return {
      getFiles() {
        return selectedFiles.slice();
      },

      clear() {
        selectedFiles.forEach(file => {
          const url = objectUrls.get(file);
          if (url) URL.revokeObjectURL(url);
        });

        selectedFiles.length = 0;
        objectUrls.clear();
        input.value = "";
        renderPreviews();
        showMessage("");
      },

      async upload({ client, userId, listingId }) {
        if (!client) {
          throw new Error("Supabase client is unavailable.");
        }

        if (!userId || !listingId) {
          throw new Error(
            "User ID and listing ID are required for upload."
          );
        }

        const files = selectedFiles.slice();
        const uploaded = [];

        if (!files.length) return uploaded;

        showMessage("Uploading photos...");

        try {
          // Confirm that the current session belongs to this user.
          const { data, error } = await client.auth.getUser();

          if (error) throw error;

          if (!data.user || data.user.id !== userId) {
            throw new Error(
              "Your session changed. Please sign in again."
            );
          }

          for (const file of files) {
            const extension = {
              "image/jpeg": "jpg",
              "image/png": "png",
              "image/webp": "webp"
            }[file.type];

            if (
              !extension ||
              !ALLOWED_TYPES.includes(file.type) ||
              file.size > MAX_FILE_SIZE
            ) {
              throw new Error(
                "A selected image is no longer valid."
              );
            }

            const filename =
              crypto.randomUUID() + "." + extension;

            const path =
              userId + "/" + listingId + "/" + filename;

            const { error: uploadError } = await client.storage
              .from(BUCKET)
              .upload(path, file, {
                contentType: file.type,
                upsert: false,
                cacheControl: "3600"
              });

            if (uploadError) throw uploadError;

            const { data: publicData } = client.storage
              .from(BUCKET)
              .getPublicUrl(path);

            uploaded.push({
              path,
              url: publicData.publicUrl
            });
          }

          showMessage("Photos uploaded successfully.");
          return uploaded;
        } catch (error) {
          showMessage(
            "Photo upload failed: " +
              (error.message || "Unknown error"),
            true
          );

          // Return successful uploads so the caller can clean them
          // up or retain their paths if a later upload fails.
          error.uploadedImages = uploaded;
          throw error;
        }
      },

      destroy() {
        selectedFiles.forEach(file => {
          const url = objectUrls.get(file);
          if (url) URL.revokeObjectURL(url);
        });

        selectedFiles.length = 0;
        objectUrls.clear();
        container.replaceChildren();
      }
    };
  }

  window.MadanListingImages = {
    createPicker,
    maxImages: MAX_IMAGES,
    maxFileSize: MAX_FILE_SIZE
  };
})();
