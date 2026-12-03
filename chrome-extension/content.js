document.addEventListener("click", (event) => {
    const link = event.target.closest("a[href^='tel:']");

    if (!link) return;

    let phone = decodeURIComponent(
        link.getAttribute("href").substring(4)
    );

    phone = phone.trim().replace(/[\s()-]/g, "");

    if (/^[6-9]\d{9}$/.test(phone)) {
        phone = "+91" + phone;
    }

    if (!/^\+?[1-9]\d{7,14}$/.test(phone)) {
        return;
    }

    chrome.storage.local.set({
        selectedPhone: phone
    });
});