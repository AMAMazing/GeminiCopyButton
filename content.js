// content.js

const HOSTNAME = window.location.hostname;
const IS_AI_STUDIO = HOSTNAME.includes('aistudio.google.com');
const IS_GEMINI = HOSTNAME.includes('gemini.google.com');

// Placeholder Text Logic
const DESIRED_PLACEHOLDER_TEXT = "Type something";
let textareaSpecificObserver = null;
let observedTextarea = null;
let rollingPlaceholderSpecificObserver = null;
let observedRollingPlaceholder = null;

function disconnectSpecificObservers() {
    if (textareaSpecificObserver) {
        textareaSpecificObserver.disconnect();
        textareaSpecificObserver = null;
        observedTextarea = null;
    }
    if (rollingPlaceholderSpecificObserver) {
        rollingPlaceholderSpecificObserver.disconnect();
        rollingPlaceholderSpecificObserver = null;
        observedRollingPlaceholder = null;
    }
}

function findPromptTextarea() {
    const candidates = document.querySelectorAll([
        'textarea.textarea.gmat-body-medium',
        'textarea[placeholder*="example prompt" i]',
        'textarea[aria-label*="example prompt" i]',
        'ms-prompt-box textarea',
        'ms-prompt-input-wrapper textarea',
        'ms-autosize-textarea textarea[aria-label*="prompt" i]',
        'ms-autosize-textarea textarea[placeholder*="Start typing" i]'
    ].join(', '));

    for (const candidate of candidates) {
        const ariaLabel = (candidate.getAttribute('aria-label') || '').toLowerCase();
        if (ariaLabel.includes('system instruction')) continue;
        return candidate;
    }
    return null;
}

function ensureStaticInputPlaceholder() {
    if (!IS_AI_STUDIO) return;

    const textarea = findPromptTextarea();
    if (textarea) {
        if (textarea.placeholder !== DESIRED_PLACEHOLDER_TEXT) {
            textarea.placeholder = DESIRED_PLACEHOLDER_TEXT;
        }
        const currentAriaLabel = textarea.getAttribute('aria-label');
        if (currentAriaLabel && /example prompt|start typing/i.test(currentAriaLabel) && currentAriaLabel !== DESIRED_PLACEHOLDER_TEXT) {
            textarea.setAttribute('aria-label', DESIRED_PLACEHOLDER_TEXT);
        }
        if (textarea !== observedTextarea) {
            if (textareaSpecificObserver) {
                textareaSpecificObserver.disconnect();
            }
            observedTextarea = textarea;
            textareaSpecificObserver = new MutationObserver(mutations => {
                mutations.forEach(mutation => {
                    if (mutation.type === 'attributes') {
                        if (mutation.attributeName === 'placeholder' && textarea.placeholder !== DESIRED_PLACEHOLDER_TEXT) {
                            textarea.placeholder = DESIRED_PLACEHOLDER_TEXT;
                        }
                        if (mutation.attributeName === 'aria-label') {
                            const newAriaLabel = textarea.getAttribute('aria-label');
                            if (newAriaLabel && /example prompt|start typing/i.test(newAriaLabel) && newAriaLabel !== DESIRED_PLACEHOLDER_TEXT) {
                                textarea.setAttribute('aria-label', DESIRED_PLACEHOLDER_TEXT);
                            }
                        }
                    }
                });
            });
            textareaSpecificObserver.observe(textarea, { attributes: true });
        }
    } else if (textareaSpecificObserver) {
        textareaSpecificObserver.disconnect();
        textareaSpecificObserver = null;
        observedTextarea = null;
    }

    const rollingPlaceholder = document.querySelector('ms-input-rolling-placeholder');
    if (rollingPlaceholder) {
        if (rollingPlaceholder.textContent.trim() !== DESIRED_PLACEHOLDER_TEXT) {
            while (rollingPlaceholder.firstChild) {
                rollingPlaceholder.removeChild(rollingPlaceholder.firstChild);
            }
            rollingPlaceholder.textContent = DESIRED_PLACEHOLDER_TEXT;
        }
        if (rollingPlaceholder !== observedRollingPlaceholder) {
            if (rollingPlaceholderSpecificObserver) {
                rollingPlaceholderSpecificObserver.disconnect();
            }
            observedRollingPlaceholder = rollingPlaceholder;
            rollingPlaceholderSpecificObserver = new MutationObserver(() => {
                if (rollingPlaceholder.textContent.trim() !== DESIRED_PLACEHOLDER_TEXT) {
                    while (rollingPlaceholder.firstChild) {
                        rollingPlaceholder.removeChild(rollingPlaceholder.firstChild);
                    }
                    rollingPlaceholder.textContent = DESIRED_PLACEHOLDER_TEXT;
                }
            });
            rollingPlaceholderSpecificObserver.observe(rollingPlaceholder, { childList: true, characterData: true, subtree: true });
        }
    } else {
        if (rollingPlaceholderSpecificObserver) {
            rollingPlaceholderSpecificObserver.disconnect();
            rollingPlaceholderSpecificObserver = null;
            observedRollingPlaceholder = null;
        }
        const placeholderOverlayDiv = document.querySelector('div.placeholder-overlay[slot="autosize-textarea"], div.placeholder-overlay');
        if (placeholderOverlayDiv && !placeholderOverlayDiv.querySelector('ms-input-rolling-placeholder')) {
            if (placeholderOverlayDiv.textContent.trim() !== DESIRED_PLACEHOLDER_TEXT) {
                while (placeholderOverlayDiv.firstChild) {
                    placeholderOverlayDiv.removeChild(placeholderOverlayDiv.firstChild);
                }
                placeholderOverlayDiv.textContent = DESIRED_PLACEHOLDER_TEXT;
            }
        }
    }
}

// Utility function to remove elements with classes containing specific text
function removeElementsWithClassContaining(container, classSubstring) {
    const elements = container.querySelectorAll('*');
    elements.forEach(element => {
        if (element.className && typeof element.className === 'string') {
            if (element.className.includes(classSubstring)) {
                element.remove();
            }
        } else if (element.classList) {
            const classArray = Array.from(element.classList);
            if (classArray.some(className => className.includes(classSubstring))) {
                element.remove();
            }
        }
    });
}

// Remove AI Studio Hallucinations Disclaimer
function injectHideDisclaimerStyle() {
    if (!IS_AI_STUDIO || document.getElementById('ai-studio-hide-disclaimer-style')) return;
    const style = document.createElement('style');
    style.id = 'ai-studio-hide-disclaimer-style';
    style.textContent = `
        ms-hallucinations-disclaimer,
        .chat-hallucinations-disclaimer {
            display: none !important;
        }
    `;
    (document.head || document.documentElement).appendChild(style);
}

function removeAIStudioDisclaimer(node) {
    if (!node || node.nodeType !== Node.ELEMENT_NODE) return;
    if (node.matches('ms-hallucinations-disclaimer, .chat-hallucinations-disclaimer')) {
        node.remove();
        return;
    }
    node.querySelectorAll('ms-hallucinations-disclaimer, .chat-hallucinations-disclaimer').forEach(el => el.remove());
}

// Auto Skip Button Function
function tryClickSkipButton(node) {
    if (!node || node.nodeType !== Node.ELEMENT_NODE) return false;
    const skipButton = node.matches('button[data-test-id="skip-button"]')
        ? node
        : node.querySelector('button[data-test-id="skip-button"]');
    if (skipButton) {
        console.log("AI Studio Skip button found, clicking now.");
        skipButton.click();
        return true;
    }
    return false;
}

// AI Studio Selectors & Helpers (supports both new and legacy AI Studio UI)
const AI_STUDIO_MODEL_TURN_SELECTOR = [
    'ms-chat-turn',
    '.chat-turn-container.model'
].join(', ');

const AI_STUDIO_THUMBS_BUTTON_SELECTOR = [
    'button[aria-label="Good response"]',
    'button[aria-label="Bad response"]',
    'button[aria-label*="Good response" i]',
    'button[aria-label*="Bad response" i]',
    'button[aria-label*="Thumbs up" i]',
    'button[aria-label*="Thumbs down" i]',
    'button[aria-label="Like" i]',
    'button[aria-label="Dislike" i]',
    'button[aria-label="Like response" i]',
    'button[aria-label="Dislike response" i]',
    'button[iconname="thumb_up"]',
    'button[iconname="thumb_down"]',
    'button[name="thumbs-up"]',
    'button[name="thumbs-down"]',
    'ms-thumb-up-button button',
    'ms-thumb-down-button button',
    'button.response-feedback-button'
].join(', ');

const AI_STUDIO_IGNORED_CONTENT_SELECTOR = [
    'ms-thought-chunk',
    '.thought-container',
    '.thinking-container',
    '.turn-footer',
    '.turn-action-strip',
    '.turn-actions',
    '.response-actions',
    '.model-turn-footer',
    '.custom-copy-button-row',
    'ms-chat-turn-options'
].join(', ');

const THUMB_ICON_NAMES = new Set([
    'thumb_up',
    'thumb_down',
    'thumb_up_off_alt',
    'thumb_down_off_alt',
    'thumb_up_alt',
    'thumb_down_alt'
]);

const aiStudioTurnStates = new WeakMap();
const pendingAIStudioTurns = new Set();
let pendingAIStudioPollTimer = null;
let aiStudioRescanTimer = null;

function isOwnExtensionNode(node) {
    if (!node || node.nodeType !== Node.ELEMENT_NODE) return false;
    return Boolean(
        node.hasAttribute('data-gemini-copy-temp') ||
        node.classList.contains('custom-copy-button-row') ||
        node.classList.contains('custom-copy-button') ||
        node.classList.contains('custom-copy-image-button') ||
        node.classList.contains('gemini-custom-button-wrapper')
    );
}

function isInsideCodeBlock(element) {
    return Boolean(element && element.closest('ms-code-block, .code-block, pre, code'));
}

function isElementHidden(element) {
    if (!element || !element.isConnected) return true;
    if (element.hidden || element.getAttribute('aria-hidden') === 'true') return true;
    const style = window.getComputedStyle(element);
    return style.display === 'none' || style.visibility === 'hidden';
}

function isAIStudioTurnGenerating(turnContainer) {
    if (!turnContainer || !turnContainer.isConnected) return false;

    const generatingHeaders = turnContainer.querySelectorAll(
        '[data-test-id="generating-header"], .generating-header'
    );
    for (const header of generatingHeaders) {
        if (!isElementHidden(header)) {
            return true;
        }
    }

    const generatingTitles = turnContainer.querySelectorAll('.generating-title');
    for (const title of generatingTitles) {
        if (!isElementHidden(title) && /generating/i.test(title.textContent || '')) {
            return true;
        }
    }

    return false;
}

function isLikeOrDislikeButton(button) {
    if (!button || button.nodeType !== Node.ELEMENT_NODE) return false;
    if (button.disabled || button.hidden || button.getAttribute('aria-disabled') === 'true') return false;
    if (isInsideCodeBlock(button)) return false;
    if (button.closest('ms-thought-chunk, .thought-container, .thinking-container')) return false;

    if (button.matches(AI_STUDIO_THUMBS_BUTTON_SELECTOR)) {
        return true;
    }

    const icons = button.querySelectorAll('mat-icon, .material-symbols-outlined, .material-symbols-rounded, .material-icons, .google-symbols');
    for (const icon of icons) {
        const iconText = (icon.textContent || '').trim().toLowerCase();
        if (THUMB_ICON_NAMES.has(iconText)) {
            return true;
        }
    }

    return false;
}

function isUserTurnElement(element) {
    if (!element) return false;
    if (element.matches('.user-turn, [data-turn-role="User"], .chat-turn-container.user, .user-prompt-container')) {
        return true;
    }
    return Boolean(element.querySelector('[data-turn-role="User"], .chat-turn-container.user, .user-prompt-container'));
}

function isModelTurnElement(element) {
    if (!element || isUserTurnElement(element)) return false;
    if (element.matches('.agent-turn, [data-turn-role="Model"], .chat-turn-container.model, .model-prompt-container')) {
        return true;
    }
    return Boolean(element.querySelector(
        '[data-turn-role="Model"], .chat-turn-container.model, .model-prompt-container'
    ));
}

function getCanonicalAIStudioTurn(node) {
    if (!node || node.nodeType !== Node.ELEMENT_NODE) return null;

    const chatTurn = node.closest('ms-chat-turn');
    if (chatTurn) {
        return isModelTurnElement(chatTurn) ? chatTurn : null;
    }

    const modelContainer = node.closest('.chat-turn-container.model');
    if (modelContainer) {
        return isUserTurnElement(modelContainer) ? null : modelContainer;
    }

    return null;
}

function findAIStudioFeedbackActionBar(turnContainer) {
    if (!turnContainer || !isModelTurnElement(turnContainer)) return null;

    const buttons = turnContainer.querySelectorAll('button');
    let feedbackButton = null;
    for (const btn of buttons) {
        if (isLikeOrDislikeButton(btn)) {
            feedbackButton = btn;
            break;
        }
    }

    if (!feedbackButton) {
        return null;
    }

    const actionBar = feedbackButton.closest(
        'div.turn-action-strip, .turn-action-strip, [role="toolbar"][aria-label*="Response actions" i], div.turn-footer, .turn-footer, .turn-actions, .response-actions, .model-turn-footer'
    ) || feedbackButton.closest('[role="toolbar"]') || feedbackButton.parentElement;

    if (!actionBar || actionBar === turnContainer || isInsideCodeBlock(actionBar) || !actionBar.parentElement) {
        return null;
    }

    return actionBar;
}

function findAIStudioImage(turnContainer) {
    const candidates = turnContainer.querySelectorAll([
        '.image-container img',
        'ms-image-chunk img',
        'ms-media-chunk img',
        'img.decoded-image',
        '.turn-content img[src^="blob:"]',
        '.turn-content img[src^="data:image/"]',
        '.model-prompt-container img[src^="blob:"]',
        '.model-prompt-container img[src^="data:image/"]'
    ].join(', '));

    for (const img of candidates) {
        if (img.closest('ms-grounding-sources, .grounding-sources, .avatar, .turn-footer, .turn-action-strip')) continue;
        const alt = (img.getAttribute('alt') || '').toLowerCase();
        if (alt.includes('avatar') || alt.includes('profile')) continue;
        return img;
    }
    return null;
}

function findAIStudioCodeBlock(turnContainer) {
    const blocks = turnContainer.querySelectorAll('ms-code-block, .code-block, pre code, pre');
    for (const block of blocks) {
        if (block.closest(AI_STUDIO_IGNORED_CONTENT_SELECTOR)) continue;
        return block;
    }
    return null;
}

function getAIStudioContentMetrics(turnContainer) {
    const root = turnContainer.querySelector('.turn-content, .model-prompt-container') || turnContainer;
    let totalLength = 0;
    let tail = '';

    const walker = document.createTreeWalker(
        root,
        NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
        {
            acceptNode(node) {
                if (node.nodeType === Node.ELEMENT_NODE) {
                    return node.matches(AI_STUDIO_IGNORED_CONTENT_SELECTOR)
                        ? NodeFilter.FILTER_REJECT
                        : NodeFilter.FILTER_SKIP;
                }
                return NodeFilter.FILTER_ACCEPT;
            }
        }
    );

    let current = walker.nextNode();
    while (current) {
        const chunk = (current.nodeValue || '').trim();
        if (chunk) {
            totalLength += chunk.length;
            tail = (tail + chunk).slice(-120);
        }
        current = walker.nextNode();
    }

    return { totalLength, tail };
}

function getAIStudioContentSignature(turnContainer) {
    const { totalLength, tail } = getAIStudioContentMetrics(turnContainer);
    const hasCode = findAIStudioCodeBlock(turnContainer) ? '1' : '0';
    const hasImage = findAIStudioImage(turnContainer) ? '1' : '0';
    return `${totalLength}:${tail}|c:${hasCode}|i:${hasImage}`;
}

function hasAIStudioTurnContent(turnContainer) {
    if (findAIStudioCodeBlock(turnContainer) || findAIStudioImage(turnContainer)) {
        return true;
    }
    const { totalLength } = getAIStudioContentMetrics(turnContainer);
    return totalLength > 0;
}

function isAIStudioTurnReady(turnContainer) {
    if (!turnContainer || !turnContainer.isConnected) return false;
    if (!isModelTurnElement(turnContainer)) return false;
    if (isAIStudioTurnGenerating(turnContainer)) return false;
    if (!findAIStudioFeedbackActionBar(turnContainer)) return false;
    if (!hasAIStudioTurnContent(turnContainer)) return false;
    return true;
}

function revealCollapsedCodeBlocksInClone(clonedElement) {
    clonedElement.querySelectorAll('details').forEach(details => {
        details.open = true;
    });

    clonedElement.querySelectorAll(
        'ms-code-block, .code-block, .mat-expansion-panel, .mat-expansion-panel-content, .mat-expansion-panel-body, .code-block-content, pre, code'
    ).forEach(el => {
        if (el.hidden) {
            el.hidden = false;
        }
        el.removeAttribute('aria-hidden');
        if (el.classList && el.classList.contains('mat-expansion-panel')) {
            el.classList.add('mat-expanded');
        }
        if (el.style) {
            el.style.setProperty('visibility', 'visible', 'important');
            el.style.setProperty('opacity', '1', 'important');
            el.style.setProperty('content-visibility', 'visible', 'important');
            if (el.matches('.mat-expansion-panel-content, .mat-expansion-panel-body, .code-block-content, pre')) {
                el.style.setProperty('display', 'block', 'important');
                el.style.setProperty('height', 'auto', 'important');
                el.style.setProperty('max-height', 'none', 'important');
                el.style.setProperty('overflow', 'visible', 'important');
            }
        }
    });

    clonedElement.querySelectorAll('ms-code-block *, .code-block *').forEach(el => {
        if (el.hidden) {
            el.hidden = false;
        }
        el.removeAttribute('aria-hidden');
        if (el.style && el.style.visibility === 'hidden') {
            el.style.setProperty('visibility', 'visible', 'important');
        }
        if (el.style && el.style.display === 'none') {
            el.style.removeProperty('display');
        }
    });
}

function extractFormattedTextFromClone(clonedElement) {
    const tempWrapper = document.createElement('div');
    tempWrapper.setAttribute('data-gemini-copy-temp', 'true');
    tempWrapper.style.cssText = 'position: fixed; left: -99999px; top: -99999px; width: 1000px; opacity: 0; pointer-events: none; z-index: -1;';
    tempWrapper.appendChild(clonedElement);
    document.body.appendChild(tempWrapper);
    try {
        return (clonedElement.innerText || clonedElement.textContent || '').trim();
    } finally {
        tempWrapper.remove();
    }
}

function extractAIStudioResponseText(turnContainer) {
    let targetElements = [];
    const primaryContent = turnContainer.querySelector('.turn-content, .model-prompt-container');

    if (primaryContent) {
        targetElements = [primaryContent];
    } else {
        const chunks = Array.from(turnContainer.querySelectorAll('ms-text-chunk, ms-cmark-node, .markdown, ms-code-block'))
            .filter(el => !el.closest('ms-thought-chunk, .thought-container, .thinking-container'));
        if (chunks.length > 0) {
            targetElements = chunks.filter(el => !chunks.some(other => other !== el && other.contains(el)));
        } else {
            targetElements = [turnContainer];
        }
    }

    const parts = targetElements.map(element => {
        const clonedElement = element.cloneNode(true);

        clonedElement.querySelectorAll([
            'ms-thought-chunk',
            '.thought-container',
            '.thinking-container',
            'ms-grounding-sources',
            '.grounding-sources',
            '.turn-action-strip',
            '.turn-footer',
            '.turn-actions',
            '.actions-container',
            '.custom-copy-button-row',
            '.custom-copy-button',
            '.custom-copy-image-button',
            'ms-chat-turn-options',
            'mat-icon',
            '.material-symbols-outlined',
            '.material-symbols-rounded',
            '.material-icons',
            '.google-symbols',
            'ms-code-block mat-expansion-panel-header',
            'ms-code-block .code-block-header',
            'ms-code-block footer',
            'ms-code-block button',
            '.model-run-time-pill',
            '.token-count',
            'button'
        ].join(', ')).forEach(el => el.remove());

        removeElementsWithClassContaining(clonedElement, 'code-block-decoration');
        removeElementsWithClassContaining(clonedElement, 'mat-expansion-panel-header');
        removeElementsWithClassContaining(clonedElement, 'author-label');
        removeElementsWithClassContaining(clonedElement, 'timestamp');

        const generatedLabel = clonedElement.querySelector('span.name');
        if (generatedLabel && /^(Generated|generates)/i.test(generatedLabel.innerText || generatedLabel.textContent || '')) {
            generatedLabel.remove();
        }

        revealCollapsedCodeBlocksInClone(clonedElement);

        return extractFormattedTextFromClone(clonedElement);
    }).filter(Boolean);

    return parts
        .join('\n\n')
        .replace(/IGNORE_WHEN_COPYING_START[\s\S]*?IGNORE_WHEN_COPYING_END/g, '')
        .trim();
}

async function extractAIStudioResponseTextWithLazyFallback(turnContainer) {
    let responseContent = extractAIStudioResponseText(turnContainer);
    if (responseContent) {
        return responseContent;
    }

    // Fallback for lazily-rendered collapsed code blocks whose <code> is not in the DOM until expanded
    const collapsedToggles = Array.from(turnContainer.querySelectorAll(
        'ms-code-block mat-expansion-panel-header[aria-expanded="false"], ms-code-block button[aria-expanded="false"]'
    )).filter(el => !el.closest('ms-thought-chunk, .thought-container, .thinking-container'));

    if (collapsedToggles.length === 0) {
        return responseContent;
    }

    collapsedToggles.forEach(toggle => toggle.click());
    await new Promise(resolve => setTimeout(resolve, 60));
    responseContent = extractAIStudioResponseText(turnContainer);
    collapsedToggles.forEach(toggle => {
        if (toggle.isConnected && toggle.getAttribute('aria-expanded') === 'true') {
            toggle.click();
        }
    });

    return responseContent;
}

async function blobToPngBlob(blob) {
    const bitmap = await createImageBitmap(blob);
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(bitmap, 0, 0);
    bitmap.close();
    return new Promise((resolve, reject) => {
        canvas.toBlob(pngBlob => {
            if (pngBlob) resolve(pngBlob);
            else reject(new Error('Failed to convert image to PNG'));
        }, 'image/png');
    });
}

async function copyImageToClipboard(imageElement) {
    const response = await fetch(imageElement.src);
    const blob = await response.blob();
    if (blob.type === 'image/png') {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        return;
    }
    try {
        const pngBlob = await blobToPngBlob(blob);
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': pngBlob })]);
    } catch {
        await navigator.clipboard.write([new ClipboardItem({ [blob.type]: blob })]);
    }
}

function insertButtonBelowActionBar(actionBar, button) {
    const buttonRow = document.createElement('div');
    buttonRow.className = 'custom-copy-button-row';
    buttonRow.style.cssText = `
        display: flex;
        align-items: center;
        justify-content: flex-start;
        width: 100%;
        margin-top: 6px;
    `;
    buttonRow.appendChild(button);
    actionBar.insertAdjacentElement('afterend', buttonRow);
}

function createAIStudioCopyButton(turnContainer) {
    if (isAIStudioTurnGenerating(turnContainer)) {
        return;
    }

    if (turnContainer.querySelector('.custom-copy-button-row, .custom-copy-button, .custom-copy-image-button')) {
        return;
    }

    const actionBar = findAIStudioFeedbackActionBar(turnContainer);
    if (!actionBar) {
        return;
    }

    const imageElement = findAIStudioImage(turnContainer);

    if (imageElement) {
        const copyImageButton = document.createElement('button');
        copyImageButton.type = 'button';
        copyImageButton.className = 'custom-copy-image-button';
        copyImageButton.textContent = 'Copy Image';
        copyImageButton.style.cssText = `
            display: inline-flex; align-items: center; justify-content: center;
            flex-shrink: 0; white-space: nowrap; height: 28px; line-height: 1;
            padding: 4px 12px; background-color: #34a853; color: white; border: none;
            border-radius: 4px; cursor: pointer; font-size: 13px; font-weight: 500;
            font-family: "Google Sans Text", "Google Sans", Roboto, sans-serif;
            margin: 0; z-index: 1;
        `;
        copyImageButton.addEventListener('mouseover', () => {
            if (copyImageButton.textContent === 'Copy Image') {
                copyImageButton.style.backgroundColor = '#2c8a42';
            }
        });
        copyImageButton.addEventListener('mouseout', () => {
            if (copyImageButton.textContent === 'Copy Image') {
                copyImageButton.style.backgroundColor = '#34a853';
            }
        });
        copyImageButton.addEventListener('click', async (event) => {
            event.stopPropagation();
            event.preventDefault();
            copyImageButton.textContent = 'Copying...';
            try {
                const liveImage = findAIStudioImage(turnContainer) || imageElement;
                await copyImageToClipboard(liveImage);
                copyImageButton.textContent = 'Image Copied!';
                setTimeout(() => {
                    copyImageButton.textContent = 'Copy Image';
                }, 2000);
            } catch (err) {
                console.error('Failed to copy image:', err);
                copyImageButton.textContent = 'Error!';
                copyImageButton.style.backgroundColor = '#ea4335';
                setTimeout(() => {
                    copyImageButton.textContent = 'Copy Image';
                    copyImageButton.style.backgroundColor = '#34a853';
                }, 2000);
            }
        });
        insertButtonBelowActionBar(actionBar, copyImageButton);
    } else {
        const copyButton = document.createElement('button');
        copyButton.type = 'button';
        copyButton.className = 'custom-copy-button';
        copyButton.textContent = 'Copy Response';
        copyButton.style.cssText = `
            display: inline-flex; align-items: center; justify-content: center;
            flex-shrink: 0; white-space: nowrap; height: 28px; line-height: 1;
            padding: 4px 12px; background-color: #1a73e8; color: white; border: none;
            border-radius: 4px; cursor: pointer; font-size: 13px; font-weight: 500;
            font-family: "Google Sans Text", "Google Sans", Roboto, sans-serif;
            margin: 0; z-index: 1;
        `;
        copyButton.addEventListener('mouseover', () => {
            if (copyButton.textContent === 'Copy Response') {
                copyButton.style.backgroundColor = '#1557b0';
            }
        });
        copyButton.addEventListener('mouseout', () => {
            if (copyButton.textContent === 'Copy Response') {
                copyButton.style.backgroundColor = '#1a73e8';
            }
        });
        copyButton.addEventListener('click', async (event) => {
            event.stopPropagation();
            event.preventDefault();
            try {
                const responseContent = await extractAIStudioResponseTextWithLazyFallback(turnContainer);
                await navigator.clipboard.writeText(responseContent);
                copyButton.textContent = 'Copied!';
                copyButton.style.backgroundColor = '#34a853';
                setTimeout(() => {
                    copyButton.textContent = 'Copy Response';
                    copyButton.style.backgroundColor = '#1a73e8';
                }, 2000);
            } catch (err) {
                console.error('Failed to copy:', err);
                copyButton.textContent = 'Error!';
                copyButton.style.backgroundColor = '#ea4335';
                setTimeout(() => {
                    copyButton.textContent = 'Copy Response';
                    copyButton.style.backgroundColor = '#1a73e8';
                }, 2000);
            }
        });
        insertButtonBelowActionBar(actionBar, copyButton);
    }

    pendingAIStudioTurns.delete(turnContainer);
}

function ensurePendingAIStudioPoll() {
    if (pendingAIStudioPollTimer || pendingAIStudioTurns.size === 0) return;

    pendingAIStudioPollTimer = setInterval(() => {
        const now = Date.now();
        for (const turn of Array.from(pendingAIStudioTurns)) {
            if (!turn.isConnected || (turn.querySelector('.custom-copy-button-row') && !isAIStudioTurnGenerating(turn))) {
                pendingAIStudioTurns.delete(turn);
                continue;
            }
            const state = aiStudioTurnStates.get(turn);
            if (!state) {
                pendingAIStudioTurns.delete(turn);
                continue;
            }
            if (now - state.lastActivityAt > 30000 && !isAIStudioTurnReady(turn) && !isAIStudioTurnGenerating(turn)) {
                pendingAIStudioTurns.delete(turn);
                continue;
            }
            scheduleAIStudioButtonCheck(turn, false);
        }

        if (pendingAIStudioTurns.size === 0 && pendingAIStudioPollTimer) {
            clearInterval(pendingAIStudioPollTimer);
            pendingAIStudioPollTimer = null;
        }
    }, 600);
}

function scheduleAIStudioRescan() {
    if (aiStudioRescanTimer) return;
    aiStudioRescanTimer = setTimeout(() => {
        aiStudioRescanTimer = null;
        scanAIStudioNode(document.body);
    }, 250);
}

function scheduleAIStudioButtonCheck(turnContainer, markActivity = true) {
    if (!turnContainer || !turnContainer.isConnected) {
        pendingAIStudioTurns.delete(turnContainer);
        return;
    }

    const existingRow = turnContainer.querySelector('.custom-copy-button-row');
    if (existingRow) {
        const actionBar = findAIStudioFeedbackActionBar(turnContainer);
        if (!actionBar || isAIStudioTurnGenerating(turnContainer)) {
            existingRow.remove();
        } else {
            pendingAIStudioTurns.delete(turnContainer);
            if (actionBar.nextElementSibling !== existingRow) {
                actionBar.insertAdjacentElement('afterend', existingRow);
            }
            return;
        }
    }

    const state = aiStudioTurnStates.get(turnContainer);
    if (!state) return;

    if (markActivity) {
        state.lastActivityAt = Date.now();
    }

    pendingAIStudioTurns.add(turnContainer);
    ensurePendingAIStudioPoll();

    if (!isAIStudioTurnReady(turnContainer)) {
        if (state.stabilityTimer) {
            clearTimeout(state.stabilityTimer);
            state.stabilityTimer = null;
        }
        return;
    }

    const currentSignature = getAIStudioContentSignature(turnContainer);
    const contentChanged = currentSignature !== state.lastSignature;
    state.lastSignature = currentSignature;

    if (state.stabilityTimer) {
        if (!contentChanged) {
            return;
        }
        clearTimeout(state.stabilityTimer);
    }

    state.stabilityTimer = setTimeout(() => {
        state.stabilityTimer = null;
        if (!isAIStudioTurnReady(turnContainer)) return;
        if (turnContainer.querySelector('.custom-copy-button-row')) {
            pendingAIStudioTurns.delete(turnContainer);
            return;
        }

        const latestSignature = getAIStudioContentSignature(turnContainer);
        if (latestSignature !== state.lastSignature) {
            scheduleAIStudioButtonCheck(turnContainer);
            return;
        }
        createAIStudioCopyButton(turnContainer);
    }, 500);
}

function watchAIStudioTurn(turnContainer) {
    if (!turnContainer || !isModelTurnElement(turnContainer)) return;

    if (aiStudioTurnStates.has(turnContainer)) {
        scheduleAIStudioButtonCheck(turnContainer);
        return;
    }

    const observer = new MutationObserver(() => {
        scheduleAIStudioButtonCheck(turnContainer);
    });

    aiStudioTurnStates.set(turnContainer, {
        observer,
        stabilityTimer: null,
        lastSignature: '',
        lastActivityAt: Date.now()
    });

    observer.observe(turnContainer, {
        childList: true,
        subtree: true,
        characterData: true,
        attributes: true,
        attributeFilter: [
            'disabled',
            'aria-disabled',
            'hidden',
            'aria-hidden',
            'aria-busy',
            'aria-expanded',
            'class',
            'data-test-id',
            'data-turn-role'
        ]
    });
    scheduleAIStudioButtonCheck(turnContainer);
}

function scanAIStudioNode(root) {
    if (!root || root.nodeType !== Node.ELEMENT_NODE) return;

    const directTurn = getCanonicalAIStudioTurn(root);
    if (directTurn) {
        watchAIStudioTurn(directTurn);
    }

    const matches = root.querySelectorAll(AI_STUDIO_MODEL_TURN_SELECTOR);
    const seen = new Set();
    matches.forEach(match => {
        const turn = getCanonicalAIStudioTurn(match);
        if (turn && !seen.has(turn)) {
            seen.add(turn);
            watchAIStudioTurn(turn);
        }
    });
}

// Gemini-Specific Functions
const observedGeminiResponses = new WeakSet();

function addGeminiCopyToResponse(responseElement) {
    if (!responseElement || observedGeminiResponses.has(responseElement)) return;
    observedGeminiResponses.add(responseElement);

    const observer = new MutationObserver(() => {
        ensureGeminiButtonIsPresent(responseElement);
    });
    observer.observe(responseElement, { childList: true, subtree: true });
    ensureGeminiButtonIsPresent(responseElement);
}

function ensureGeminiButtonIsPresent(responseElement) {
    const bottomToolbar = responseElement.querySelector('message-actions');
    const contentContainer = responseElement.querySelector('.response-container-content');
    if (!bottomToolbar || !contentContainer) {
        return;
    }
    if (contentContainer.querySelector('.gemini-custom-button-wrapper')) {
        return;
    }
    createGeminiCopyButton(responseElement, contentContainer);
}

function createGeminiCopyButton(responseElement, contentContainer) {
    const buttonWrapper = document.createElement('div');
    buttonWrapper.className = 'gemini-custom-button-wrapper';
    buttonWrapper.style.cssText = 'margin-bottom: 8px; overflow: auto;';
    const copyButton = document.createElement('button');
    copyButton.type = 'button';
    copyButton.textContent = 'Copy Response';
    copyButton.style.cssText = `
        box-sizing: border-box; font-family: "Google Sans Text", "Helvetica Neue", sans-serif;
        font-size: 13px; font-weight: 500; line-height: 20px; color: white;
        background-color: #1a73e8; border: none; border-radius: 4px; padding: 4px 12px;
        margin-left: 8px; float: right; cursor: pointer;
    `;
    copyButton.addEventListener('mouseover', () => {
        if (copyButton.textContent === 'Copy Response') {
            copyButton.style.backgroundColor = '#1557b0';
        }
    });
    copyButton.addEventListener('mouseout', () => {
        if (copyButton.textContent === 'Copy Response') {
            copyButton.style.backgroundColor = '#1a73e8';
        }
    });

    copyButton.addEventListener('click', (event) => {
        event.stopPropagation();
        event.preventDefault();

        const markdownElement = responseElement.querySelector('.markdown');
        if (!markdownElement) {
            console.error("Copy Error: Could not find '.markdown' content element.");
            return;
        }

        const clonedMarkdown = markdownElement.cloneNode(true);
        removeElementsWithClassContaining(clonedMarkdown, 'code-block-decoration');
        const codeBlockHeaders = clonedMarkdown.querySelectorAll('div.code-block-decoration');
        codeBlockHeaders.forEach(header => header.remove());
        const textToCopy = extractFormattedTextFromClone(clonedMarkdown);

        navigator.clipboard.writeText(textToCopy).then(() => {
            copyButton.textContent = 'Copied!';
            copyButton.style.backgroundColor = '#34a853';
            setTimeout(() => {
                copyButton.textContent = 'Copy Response';
                copyButton.style.backgroundColor = '#1a73e8';
            }, 2000);
        }).catch(err => {
            console.error('Failed to copy text for Gemini: ', err);
            copyButton.textContent = 'Error!';
            copyButton.style.backgroundColor = '#ea4335';
            setTimeout(() => {
                copyButton.textContent = 'Copy Response';
                copyButton.style.backgroundColor = '#1a73e8';
            }, 2000);
        });
    });

    buttonWrapper.appendChild(copyButton);
    contentContainer.prepend(buttonWrapper);
}

// Unified Main Observer
function observeMessages() {
    console.log("🚀 Initializing unified content script...");
    ensureStaticInputPlaceholder();

    if (IS_AI_STUDIO) {
        injectHideDisclaimerStyle();
        removeAIStudioDisclaimer(document.body);
        tryClickSkipButton(document.body);
        scanAIStudioNode(document.body);
    }

    if (IS_GEMINI) {
        document.querySelectorAll('model-response').forEach(addGeminiCopyToResponse);
    }

    const mainBodyObserver = new MutationObserver((mutationsList) => {
        if (IS_AI_STUDIO) {
            ensureStaticInputPlaceholder();
        }

        let shouldRescanAIStudio = false;

        for (const mutation of mutationsList) {
            if (mutation.type !== 'childList') continue;

            for (const node of mutation.addedNodes) {
                if (node.nodeType !== Node.ELEMENT_NODE) continue;
                if (isOwnExtensionNode(node)) continue;

                if (IS_AI_STUDIO) {
                    shouldRescanAIStudio = true;
                    removeAIStudioDisclaimer(node);
                    if (!node.isConnected) continue;
                    tryClickSkipButton(node);
                    scanAIStudioNode(node);
                }

                if (IS_GEMINI) {
                    if (node.matches('model-response')) {
                        addGeminiCopyToResponse(node);
                    }
                    if (node.querySelector('model-response')) {
                        node.querySelectorAll('model-response').forEach(addGeminiCopyToResponse);
                    }
                }
            }

            if (IS_AI_STUDIO && !shouldRescanAIStudio) {
                for (const node of mutation.removedNodes) {
                    if (node.nodeType === Node.ELEMENT_NODE && !isOwnExtensionNode(node)) {
                        shouldRescanAIStudio = true;
                        break;
                    }
                }
            }
        }

        if (IS_AI_STUDIO && shouldRescanAIStudio) {
            scheduleAIStudioRescan();
        }
    });

    mainBodyObserver.observe(document.body, { childList: true, subtree: true });
}

observeMessages();