// ==UserScript==
// @name         quyen kun's tool
// @namespace    http://tampermonkey.net/
// @version      3.0
// @description  Bypass visibility, enable copy/paste, bypass anti-devtools, zero website breakage.
// @author       nvr
// @match        *://*/*
// @run-at       document-start
// @grant        none
// ==/UserScript==

(function() {
    'use strict';

    // bypass Function.prototype.toString detection
    const nativeToString = Function.prototype.toString;
    const hookedFunctions = new WeakMap();

    Function.prototype.toString = function() {
        if (hookedFunctions.has(this)) {
            return hookedFunctions.get(this); // Trả về mã nguồn nguyên bản để đánh lừa
        }
        return nativeToString.call(this);
    };

    const hideHook = (fn, originalFn) => {
        hookedFunctions.set(fn, nativeToString.call(originalFn));
    };

    // 2. fake trạng thái
    const mockProperty = (obj, prop, value) => {
        if (!obj) return;
        const originalDesc = Object.getOwnPropertyDescriptor(obj, prop);
        const newGetter = function() { return value; };
        
        hideHook(newGetter, originalDesc?.get || function() {});

        Object.defineProperty(obj, prop, {
            get: newGetter,
            configurable: true // giữ config không bị phát hiện là object bị can thiệp
        });
    };

    mockProperty(Document.prototype, 'hidden', false);
    mockProperty(Document.prototype, 'visibilityState', 'visible');
    mockProperty(Document.prototype, 'webkitVisibilityState', 'visible');
    mockProperty(Document.prototype, 'hasFocus', true);

    // không die react/vue
    const blockEvents = ['visibilitychange', 'webkitvisibilitychange', 'blur', 'mouseleave'];
    const copyEvents = ['contextmenu', 'copy', 'cut', 'paste', 'selectstart'];

    const eventHandler = function(e) {
        // chỉ chặn sự kiện blur nếu xảy ra ở toàn cục
        if (e.type === 'blur' && e.target !== window && e.target !== document) {
            return;
        }
        e.stopImmediatePropagation();
    };

    // lắng nghe ở đoạn capture
    [...blockEvents, ...copyEvents].forEach(evt => {
        window.addEventListener(evt, eventHandler, true);
        document.addEventListener(evt, eventHandler, true);
    });

    // Anti-anti-debugging
    const originalSetInterval = window.setInterval;
    window.setInterval = function(handler, timeout, ...args) {
        const str = typeof handler === 'function' ? nativeToString.call(handler) : handler;
        if (str && str.includes('debugger')) {
            console.log('[NVR Tool] Đã chặn một vòng lặp anti-devtools');
            return 1; // return ID giả, không chạy code
        }
        return originalSetInterval.call(this, handler, timeout, ...args);
    };
    hideHook(window.setInterval, originalSetInterval);

    // unlock css
    window.addEventListener('DOMContentLoaded', () => {
        const style = document.createElement('style');
        style.innerHTML = `
            * {
                user-select: auto !important;
                -webkit-user-select: auto !important;
                pointer-events: auto !important;
            }
        `;
        document.documentElement.appendChild(style);
    });

})();
