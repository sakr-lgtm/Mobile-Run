chrome.runtime.onInstalled.addListener(() => {
    chrome.contextMenus.removeAll(() => {
        chrome.contextMenus.create({
            id: "mobile-run-call",
            title: "Call with Mobile Run",
            contexts: ["selection", "link"]
        });
    });
});

chrome.contextMenus.onClicked.addListener(async (info) => {
    if (info.menuItemId !== "mobile-run-call") {
        return;
    }

    let phone = info.selectionText || "";

    if (info.linkUrl && info.linkUrl.startsWith("tel:")) {
        phone = decodeURIComponent(info.linkUrl.substring(4));
    }

    phone = phone.trim().replace(/[\s()-]/g, "");

    if (/^[6-9]\d{9}$/.test(phone)) {
        phone = "+91" + phone;
    }

    if (!/^\+?[1-9]\d{7,14}$/.test(phone)) {
        return;
    }

    await chrome.storage.local.set({
        selectedPhone: phone
    });

    try {
        await chrome.action.openPopup();
    } catch (error) {
        await chrome.action.setBadgeText({
            text: "CALL"
        });
    }
});