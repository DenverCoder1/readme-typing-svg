const preview = {
  // default values for Readme Typing SVG parameters
  defaults: {
    font: "monospace",
    weight: "400",
    color: "36BCF7",
    background: "00000000",
    size: "20",
    letterSpacing: "normal",
    center: "false",
    vCenter: "false",
    multiline: "false",
    width: "400",
    widthSpeed: "false",
    height: "50",
    duration: "5000",
    pause: "0",
    delay: "0",
    repeat: "true",
    random: "false",
    separator: ";",
  },
  // input field initial values that differ from the defaults
  overrides: {
    font: "Fira Code",
    pause: "1000",
    width: "435",
  },
  // dummy text for default line values
  dummyText: [
    "The five boxing wizards jump quickly",
    "How vexingly quick daft zebras jump",
    "Quick fox jumps nightly above wizard",
    "Sphinx of black quartz, judge my vow",
    "Waltz, bad nymph, for quick jigs vex",
    "Glib jocks quiz nymph to vex dwarf",
    "Jived fox nymph grabs quick waltz",
  ],

  /**
   * Get the current parameters from the form
   * @returns {object} The current parameters
   */
  getParams() {
    // get all parameters from the .param fields
    const params = Array.from(document.querySelectorAll(".param:not([data-index])")).reduce((acc, next) => {
      // copy accumulator into local object
      let obj = acc;
      let value = next.value;
      // remove hash from any colors and remove "FF" if full opacity
      value = value.replace(/^#([A-Fa-f0-9]{6})(?:[Ff]{2})?/, "$1");
      // add value to reduction accumulator
      obj[next.id] = value;
      return obj;
    }, {});
    // add lines to parameters
    const lineInputs = Array.from(document.querySelectorAll(".param[data-index]"));
    /**
     * Merge an array of lines with a given separator
     * @param {array<HTMLInputElement>} lines The line input fields to merge
     * @param {string} separator The separator to insert between lines
     * @returns The merged lines parameter string
     */
    const mergeLines = function (lines, separator) {
      return lines
        .map((el) => el.value) // get values
        .filter((val) => val.length) // skip blank entries
        .join(separator); // join lines with separator
    };
    // change separator if it's included in the lines
    params.separator = ";";
    while (mergeLines(lineInputs, "").indexOf(params.separator) >= 0) {
      // change last character to next ascii character (';' through '@'), otherwise add a semicolon
      if (params.separator.charCodeAt(params.separator.length - 1) < "@".charCodeAt(0)) {
        params.separator =
          params.separator.slice(0, -1) +
          String.fromCharCode(params.separator.charCodeAt(params.separator.length - 1) + 1);
      } else {
        params.separator += ";";
      }
    }
    params.lines = mergeLines(lineInputs, params.separator);
    // backend validates sum(groups) == line count, so skip empty inputs
    const activeDividers = Array.from(document.querySelectorAll(".group-divider.active"));
    if (document.querySelector("#enable-groups").checked && activeDividers.length > 0) {
      const breaks = activeDividers.map((d) => Number(d.dataset.dividerAfter)).sort((a, b) => a - b);
      const segments = [0, ...breaks, lineInputs.length];
      const groups = [];
      for (let i = 0; i < segments.length - 1; i++) {
        const count = lineInputs.slice(segments[i], segments[i + 1]).filter((el) => el.value.length > 0).length;
        if (count > 0) groups.push(count);
      }
      if (groups.length > 1) {
        params.groups = groups.join(",");
      }
    }
    // the width-speed option only applies when widths are set per line
    if (!params.width.includes(";")) {
      params.widthSpeed = "false";
    }
    return params;
  },

  /**
   * Show the width-speed option only when widths are set per line
   */
  updateWidthSpeedVisibility() {
    const applies = document.querySelector("#width").value.includes(";");
    document.querySelector("#widthSpeedLabel").style.display = applies ? "" : "none";
    document.querySelector("#widthSpeed").style.display = applies ? "" : "none";
  },

  /**
   * Update the preview image and markdown
   */
  update() {
    this.updateWidthSpeedVisibility();
    const copyButtons = document.querySelectorAll(".copy-button");
    // get parameter values
    const params = this.getParams();
    // convert parameters to query string
    const query = Object.keys(params)
      .filter((key) => params[key] !== this.defaults[key]) // skip if default value
      .map((key) => this.customEncode(key) + "=" + this.customEncode(params[key])) // encode keys and values
      .join("&"); // join lines with '&' delimiter
    // generate links and markdown
    const imageURL = `${window.location.origin}?${query}`;
    const demoImageURL = `/?${query}`;
    const repoLink = "https://git.io/typing-svg";
    const md = `[![Typing SVG](${imageURL})](${repoLink})`;
    const html = `<a href="${repoLink}"><img src="${imageURL}" alt="Typing SVG" /></a>`;
    // don't update if nothing has changed
    const mdElement = document.querySelector(".md code");
    const htmlElement = document.querySelector(".html code");
    const image = document.querySelector(".output img");
    if (mdElement.innerText === md) {
      return;
    }
    // update image preview
    image.src = demoImageURL;
    image.classList.add("loading");
    // update markdown and html
    mdElement.innerText = md;
    htmlElement.innerText = html;
    // disable copy button if no lines are filled in
    copyButtons.forEach((el) => (el.disabled = !params.lines.length));
    // update URL to match parameters
    this.openPermalink();
  },

  /**
   * Encode a string for use in a URL but keep semicolons as ';' and spaces as '+'
   * @param {string} str The string to encode
   * @returns The encoded string
   */
  customEncode(str) {
    // encodeURIComponent doesn't escape ( and ), which breaks the generated
    // markdown link syntax [![...](url)](...) when they appear in the input
    return encodeURIComponent(str)
      .replace(/%3B/g, ";")
      .replace(/%20/g, "+")
      .replace(/\(/g, "%28")
      .replace(/\)/g, "%29");
  },

  setGroupsEnabled(enabled) {
    document.querySelector("#enable-groups").checked = enabled;
    document.querySelector(".lines").classList.toggle("groups-enabled", enabled);
  },

  /**
   * Create a clickable group divider element
   * @param {number} afterIndex The line index this divider sits after
   * @returns {HTMLElement} The divider element
   */
  createDivider(afterIndex) {
    // Button element so the divider is keyboard focusable and activatable; type=button stops it submitting the form.
    const divider = document.createElement("button");
    divider.type = "button";
    divider.className = "group-divider";
    divider.dataset.dividerAfter = afterIndex;
    divider.title = "Click to split into separate groups";
    divider.setAttribute("aria-label", "Toggle group break");
    divider.setAttribute("aria-pressed", "false");
    divider.innerHTML = '<span class="group-divider-label">new group</span>';
    divider.addEventListener("click", function () {
      const active = this.classList.toggle("active");
      this.setAttribute("aria-pressed", String(active));
    });
    return divider;
  },

  /**
   * Get the line inputs in display order
   * @returns {HTMLInputElement[]} The line inputs
   */
  getLineInputs() {
    return Array.from(document.querySelectorAll(".lines .param[data-index]")).sort(
      (a, b) => Number(a.dataset.index) - Number(b.dataset.index)
    );
  },

  /**
   * Begin dragging a line from its handle
   * @param {DragEvent} event The dragstart event
   */
  startLineDrag(event) {
    this._dragIndex = Number(event.currentTarget.dataset.index) - 1;
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", String(this._dragIndex + 1));
    document.querySelectorAll(`.lines [data-index="${this._dragIndex + 1}"]`).forEach((el) => {
      el.classList.add("dragging");
    });
  },

  /**
   * Clear the line drag state
   */
  finishLineDrag() {
    this._dragIndex = null;
    document.querySelectorAll(".lines .dragging").forEach((el) => el.classList.remove("dragging"));
    this.hideLineDropIndicator();
  },

  /**
   * Find where the pointer would insert the dragged line
   * @param {DragEvent} event The drag event
   * @returns {{inputs: HTMLInputElement[], insertion: number}} The line inputs and insertion index
   */
  lineDropPosition(event) {
    const inputs = this.getLineInputs();
    let insertion = inputs.length;
    for (let i = 0; i < inputs.length; i++) {
      const rect = inputs[i].getBoundingClientRect();
      if (event.clientY < rect.top + rect.height / 2) {
        insertion = i;
        break;
      }
    }
    return { inputs, insertion };
  },

  /**
   * Create the line drop indicator if it is not already present
   * @returns {HTMLElement} The drop indicator
   */
  getLineDropIndicator() {
    const parent = document.querySelector(".lines");
    let indicator = parent.querySelector(".line-drop-indicator");
    if (!indicator) {
      indicator = document.createElement("div");
      indicator.className = "line-drop-indicator";
      indicator.setAttribute("aria-hidden", "true");
      parent.appendChild(indicator);
    }
    return indicator;
  },

  /**
   * Hide the line drop indicator
   */
  hideLineDropIndicator() {
    const indicator = document.querySelector(".lines .line-drop-indicator");
    if (indicator) {
      indicator.classList.remove("visible");
    }
  },

  /**
   * Show where the dragged line will be inserted
   * @param {DragEvent} event The dragover event
   */
  onLineDragOver(event) {
    if (this._dragIndex == null) {
      return;
    }
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    const { inputs, insertion } = this.lineDropPosition(event);
    const parent = document.querySelector(".lines");
    const indicator = this.getLineDropIndicator();
    const parentRect = parent.getBoundingClientRect();
    const top =
      insertion < inputs.length
        ? inputs[insertion].getBoundingClientRect().top - parentRect.top - 4
        : inputs[inputs.length - 1].getBoundingClientRect().bottom - parentRect.top + 4;
    indicator.style.top = `${top}px`;
    indicator.classList.add("visible");
  },

  /**
   * Hide the drop indicator when leaving the line list
   * @param {DragEvent} event The dragleave event
   */
  onLineDragLeave(event) {
    const parent = document.querySelector(".lines");
    if (!event.relatedTarget || !parent.contains(event.relatedTarget)) {
      this.hideLineDropIndicator();
    }
  },

  /**
   * Move a dragged line to its drop position
   * @param {DragEvent} event The drop event
   */
  onLineDrop(event) {
    if (this._dragIndex == null) {
      return;
    }
    event.preventDefault();
    const from = this._dragIndex;
    const { inputs, insertion } = this.lineDropPosition(event);
    const to = insertion > from ? insertion - 1 : insertion;
    this.finishLineDrag();
    this.moveLine(from, to);
  },

  /**
   * Move a line with the keyboard
   * @param {KeyboardEvent} event The keydown event
   */
  handleLineKeyDown(event) {
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") {
      return;
    }
    event.preventDefault();
    const from = Number(event.currentTarget.dataset.index) - 1;
    this.moveLine(from, from + (event.key === "ArrowUp" ? -1 : 1));
  },

  /**
   * Move a line to a new position and keep focus on its handle
   * @param {number} from The zero-based source index
   * @param {number} to The zero-based destination index
   * @returns {boolean} Always returns false
   */
  moveLine(from, to) {
    const parent = document.querySelector(".lines");
    const inputs = this.getLineInputs();
    if (from === to || from < 0 || to < 0 || from >= inputs.length || to >= inputs.length) {
      return false;
    }
    const values = inputs.map((input) => input.value);
    const activeBreaks = Array.from(parent.querySelectorAll(".group-divider.active")).map((divider) =>
      Number(divider.dataset.dividerAfter)
    );
    const [moved] = values.splice(from, 1);
    values.splice(to, 0, moved);
    parent.querySelectorAll("[data-index], .group-divider").forEach((el) => el.remove());
    this.addLines(values.length);
    this.getLineInputs().forEach((input, index) => {
      input.value = values[index];
    });
    activeBreaks.forEach((afterIndex) => {
      const divider = parent.querySelector(`.group-divider[data-divider-after="${afterIndex}"]`);
      if (divider) {
        divider.classList.add("active");
        divider.setAttribute("aria-pressed", "true");
      }
    });
    this.update();
    const handle = parent.querySelector(`.drag-line[data-index="${to + 1}"]`);
    if (handle) {
      handle.focus();
    }
    return false;
  },

  /**
   * Add new line input fields
   * @param {number} count The number of lines to add
   * @returns {false} Always returns false to prevent form submission
   */
  addLines(count) {
    const parent = document.querySelector(".lines");
    for (let i = 0; i < count; i++) {
      const index = parent.querySelectorAll("input").length + 1;
      if (index > 1) {
        parent.appendChild(this.createDivider(index - 1));
      }
      // label
      const label = document.createElement("label");
      label.innerText = `Line ${index}`;
      label.setAttribute("for", `line-${index}`);
      label.dataset.index = index;
      // drag handle
      const dragHandle = document.createElement("button");
      dragHandle.type = "button";
      dragHandle.className = "drag-line";
      dragHandle.draggable = true;
      dragHandle.dataset.index = index;
      dragHandle.title = "Drag to reorder this line, or focus it and press Arrow Up or Arrow Down";
      dragHandle.setAttribute("aria-label", `Reorder line ${index}`);
      dragHandle.setAttribute("aria-keyshortcuts", "ArrowUp ArrowDown");
      dragHandle.innerHTML =
        '<svg stroke="currentColor" fill="currentColor" stroke-width="0" viewBox="0 0 24 24" height="1em" width="1em" aria-hidden="true" xmlns="http://www.w3.org/2000/svg"><path d="M8 6h2v2H8V6zm6 0h2v2h-2V6zM8 11h2v2H8v-2zm6 0h2v2h-2v-2zM8 16h2v2H8v-2zm6 0h2v2h-2v-2z"></path></svg>';
      dragHandle.addEventListener("dragstart", (event) => this.startLineDrag(event));
      dragHandle.addEventListener("dragend", () => this.finishLineDrag());
      dragHandle.addEventListener("keydown", (event) => this.handleLineKeyDown(event));
      // line input box
      const input = document.createElement("input");
      input.className = "param";
      input.type = "text";
      input.id = `line-${index}`;
      input.name = `line-${index}`;
      input.placeholder = "Enter text here";
      input.value = this.dummyText[(index - 1) % this.dummyText.length];
      input.dataset.index = index;
      // removal button
      const deleteButton = document.createElement("button");
      deleteButton.type = "button"; // otherwise pressing Enter in a line clicks the first delete button
      deleteButton.className = "delete-line btn";
      deleteButton.setAttribute("onclick", "return preview.removeLine(this.dataset.index);");
      deleteButton.innerHTML =
        '<svg stroke="currentColor" fill="currentColor"  stroke-width="0" viewBox="0 0 1024 1024" height="0.85em" width="0.85em" xmlns="http://www.w3.org/2000/svg"> <path d="M360 184h-8c4.4 0 8-3.6 8-8v8h304v-8c0 4.4 3.6 8 8 8h-8v72h72v-80c0-35.3-28.7-64-64-64H352c-35.3 0-64 28.7-64 64v80h72v-72zm504 72H160c-17.7 0-32 14.3-32 32v32c0 4.4 3.6 8 8 8h60.4l24.7 523c1.6 34.1 29.8 61 63.9 61h454c34.2 0 62.3-26.8 63.9-61l24.7-523H888c4.4 0 8-3.6 8-8v-32c0-17.7-14.3-32-32-32zM731.3 840H292.7l-24.2-512h487l-24.2 512z"> </path> </svg>';
      deleteButton.dataset.index = index;

      // add elements
      parent.appendChild(dragHandle);
      parent.appendChild(label);
      parent.appendChild(input);
      parent.appendChild(deleteButton);

      // disable button if only 1
      parent.querySelector(".delete-line.btn").disabled = index == 1;
    }

    const lineCount = parent.querySelectorAll(".param[data-index]").length;
    parent.querySelectorAll(".drag-line").forEach((handle) => {
      handle.disabled = lineCount === 1;
    });

    // update and exit
    this.update();
    return false;
  },

  /**
   * Remove a line input field
   * @param {number} index The index of the line to remove
   * @returns {false} Always returns false to prevent form submission
   */
  removeLine(index) {
    index = Number(index);
    const parent = document.querySelector(".lines");
    // A line has a divider on each side; if either was an active group boundary the
    // boundary must survive when the two neighbouring lines merge into one gap.
    const prevDivider = parent.querySelector(`.group-divider[data-divider-after="${index - 1}"]`);
    const nextDivider = parent.querySelector(`.group-divider[data-divider-after="${index}"]`);
    const boundarySurvives =
      (prevDivider && prevDivider.classList.contains("active")) ||
      (nextDivider && nextDivider.classList.contains("active"));
    // remove all elements for given property
    parent.querySelectorAll(`[data-index="${index}"]`).forEach((el) => {
      parent.removeChild(el);
    });
    // Remove the divider before the deleted line (index-1); line 1 has no preceding
    // divider, so remove the one after it instead.
    const dividerToRemove = index > 1 ? index - 1 : 1;
    const divider = parent.querySelector(`.group-divider[data-divider-after="${dividerToRemove}"]`);
    if (divider) parent.removeChild(divider);
    // divider positions shift down when a line is removed
    parent.querySelectorAll(".group-divider").forEach((div) => {
      const afterIndex = Number(div.dataset.dividerAfter);
      if (afterIndex >= index) {
        div.dataset.dividerAfter = afterIndex - 1;
      }
    });
    // nextDivider has shifted into the merged gap; re-activate it if a boundary was lost.
    if (index > 1 && nextDivider && boundarySurvives) {
      nextDivider.classList.add("active");
      nextDivider.setAttribute("aria-pressed", "true");
    }
    // update index numbers
    const labels = parent.querySelectorAll("label");
    labels.forEach((label) => {
      const labelIndex = Number(label.dataset.index);
      if (labelIndex > index) {
        label.dataset.index = labelIndex - 1;
        label.setAttribute("for", `line-${labelIndex - 1}`);
        label.innerText = `Line ${labelIndex - 1}`;
      }
    });
    const inputs = parent.querySelectorAll(".param");
    inputs.forEach((input) => {
      const inputIndex = Number(input.dataset.index);
      if (inputIndex > index) {
        input.dataset.index = inputIndex - 1;
        input.setAttribute("id", `line-${inputIndex - 1}`);
        input.setAttribute("name", `line-${inputIndex - 1}`);
      }
    });
    const buttons = parent.querySelectorAll(".delete-line.btn");
    buttons.forEach((button) => {
      const buttonIndex = Number(button.dataset.index);
      if (buttonIndex > index) {
        button.dataset.index = buttonIndex - 1;
      }
    });
    const handles = parent.querySelectorAll(".drag-line");
    handles.forEach((handle) => {
      const handleIndex = Number(handle.dataset.index);
      if (handleIndex > index) {
        handle.dataset.index = handleIndex - 1;
        handle.setAttribute("aria-label", `Reorder line ${handleIndex - 1}`);
      }
    });
    handles[0].disabled = handles.length == 1;
    // disable button if only 1
    buttons[0].disabled = buttons.length == 1;
    // update and exit
    this.update();
    return false;
  },

  /**
   * Reset all input fields to their initial values
   * @returns {false} Always returns false to prevent form submission
   */
  reset() {
    // reset all inputs
    const inputs = document.querySelectorAll(".param");
    inputs.forEach((input) => {
      let value = this.overrides[input.name] ?? this.defaults[input.name];
      if (value !== undefined) {
        if (["color", "background"].includes(input.name)) {
          input.jscolor.fromString(value);
        } else {
          input.value = value;
        }
      }
    });
    document.querySelectorAll(".group-divider.active").forEach((d) => {
      d.classList.remove("active");
      d.setAttribute("aria-pressed", "false");
    });
    this.setGroupsEnabled(false);
  },

  /**
   * Get the current parameters in a permalink format
   * @returns {string} The permalink URL
   */
  getPermalink() {
    // get parameters from form
    const params = this.getParams();
    // convert parameters to query string
    const defaultInputs = { ...this.defaults, ...this.overrides };
    defaultInputs.lines = this.dummyText[0];
    const query = Object.keys(params)
      .filter((key) => params[key] !== defaultInputs[key]) // skip if default value
      .map((key) => this.customEncode(key) + "=" + this.customEncode(params[key])) // encode keys and values
      .join("&"); // join lines with '&' delimiter
    // return permalink
    return `${window.location.origin}${window.location.pathname}` + (query ? `?${query}` : "");
  },

  /**
   * Save the current parameters to the URL
   */
  openPermalink() {
    window.history.replaceState({}, "", this.getPermalink());
  },

  /**
   * Restore the last saved parameters from the URL
   */
  restore() {
    // get parameters from URL
    const urlParams = new URLSearchParams(window.location.search);
    const params = {
      ...this.defaults,
      ...this.overrides,
      ...Object.fromEntries(urlParams),
    };
    // set all parameters
    const inputs = document.querySelectorAll(".param");
    inputs.forEach((input) => {
      let value = params[input.name];
      if (value !== undefined) {
        if (["color", "background"].includes(input.name)) {
          input.jscolor.fromString(value);
        } else {
          input.value = value;
        }
      }
    });
    // add lines
    const lines = params.lines || this.dummyText[0];
    const lineInputs = lines.split(params.separator);
    this.addLines(lineInputs.length);
    lineInputs.forEach((line, index) => {
      document.querySelector(`#line-${index + 1}`).value = line;
    });
    // groups param stores sizes, need to convert to cumulative positions for divider activation
    const groupsParam = urlParams.get("groups");
    if (groupsParam) {
      this.setGroupsEnabled(true);
      const sizes = groupsParam.split(",").map(Number);
      let pos = 0;
      for (let i = 0; i < sizes.length - 1; i++) {
        pos += sizes[i];
        const divider = document.querySelector(`.group-divider[data-divider-after="${pos}"]`);
        if (divider) {
          divider.classList.add("active");
          divider.setAttribute("aria-pressed", "true");
        }
      }
    }
  },
};

const clipboard = {
  /**
   * Copy text to the clipboard
   * @param {HTMLElement} btn The element that was clicked
   * @param {String} text The text to copy
   */
  copy(btn, text) {
    navigator.clipboard.writeText(text).then(() => {
      // set tooltip text
      btn.title = "Copied!";
    });
  },

  /**
   * Copy the text from a code block to the clipboard
   * @param {HTMLElement} btn The element that was clicked
   */
  copyCode(btn) {
    this.copy(btn, btn.parentElement.querySelector("code").innerText);
  },

  /**
   * Copy the permalink to the clipboard
   * @param {HTMLElement} btn The element that was clicked
   */
  copyPermalink(btn) {
    this.copy(btn, preview.getPermalink());
  },
};

const tooltip = {
  /**
   * Reset the tooltip text
   * @param {HTMLElement} el The element that was clicked
   */
  reset(el) {
    // remove tooltip text
    el.removeAttribute("title");
  },
};

// Listen for value changes, including paste, drag-and-drop and mobile input.
document.addEventListener("input", () => preview.update(), false);
document.addEventListener("click", () => preview.update(), false);

const lineForm = document.querySelector(".lines");
lineForm.addEventListener("dragover", (event) => preview.onLineDragOver(event));
lineForm.addEventListener("drop", (event) => preview.onLineDrop(event));
lineForm.addEventListener("dragleave", (event) => preview.onLineDragLeave(event));

document.querySelector("#enable-groups").addEventListener("change", function () {
  preview.setGroupsEnabled(this.checked);
  preview.update();
});

// checkbox listener
document.querySelector(".show-border input").addEventListener("change", function () {
  const img = document.querySelector(".output img");
  this.checked ? img.classList.add("outlined") : img.classList.remove("outlined");
});

// when the page loads
window.addEventListener(
  "load",
  () => {
    preview.restore(); // restore parameters
    preview.update(); // update preview
  },
  false
);
