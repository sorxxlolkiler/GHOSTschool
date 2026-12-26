// Адрес, куда отправлять заказы (например, форма Formspree: https://formspree.io/f/ваш_код).
// Пока строка пустая, форма работает в тестовом режиме и ничего не отправляет.
const ORDER_ENDPOINT = "";

const form = document.getElementById("order-form");

// script.js подключён и на главной, где формы нет
if (form) {
    const order = document.getElementById("order");
    const scene = document.getElementById("scene");
    const eyes = document.getElementById("eyes");
    const email = document.getElementById("email");
    const details = document.getElementById("details");
    const date = document.getElementById("date");
    const submit = document.getElementById("submit");
    const formError = document.getElementById("form-error");
    const done = document.getElementById("done");

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

    // Свои подсказки вместо стандартных окошек браузера
    form.noValidate = true;

    const now = new Date();
    date.min = [
        now.getFullYear(),
        String(now.getMonth() + 1).padStart(2, "0"),
        String(now.getDate()).padStart(2, "0"),
    ].join("-");

    // ---------- Взгляд привидения ----------

    function lookAt(x, y) {
        const box = scene.getBoundingClientRect();
        const dx = x - (box.left + box.width / 2);
        const dy = y - (box.top + box.height * 0.38);
        const distance = Math.hypot(dx, dy) || 1;
        const power = Math.min(distance / 200, 1);
        eyes.style.transform = `translate(${(dx / distance) * 14 * power}px, ${(dy / distance) * 12 * power}px)`;
    }

    // Смотрит туда, где сейчас печатают
    function lookAtText(field) {
        const box = field.getBoundingClientRect();
        lookAt(box.left + Math.min(field.value.length * 10, box.width), box.top + box.height / 2);
    }

    document.addEventListener("pointermove", (event) => {
        if (document.activeElement !== email) lookAt(event.clientX, event.clientY);
    });
    [email, details].forEach((field) => {
        field.addEventListener("focus", () => lookAtText(field));
        field.addEventListener("input", () => lookAtText(field));
    });

    // ---------- Проверка полей ----------

    function emailProblem() {
        const value = email.value.trim();
        if (!value) return "Введите почту, чтобы мы могли ответить.";
        if (!emailPattern.test(value)) return "Проверьте адрес: он должен быть вида name@mail.com.";
        return "";
    }

    function detailsProblem() {
        return details.value.trim() ? "" : "Опишите, что нужно сделать.";
    }

    function showProblem(field, text) {
        const wrap = document.getElementById(`${field.id}-field`);
        document.getElementById(`${field.id}-error`).textContent = text;
        wrap.classList.toggle("has-error", Boolean(text));
        field.setAttribute("aria-invalid", String(Boolean(text)));
    }

    function shake(field) {
        const wrap = document.getElementById(`${field.id}-field`);
        wrap.classList.remove("shake");
        void wrap.offsetWidth; // перезапускает анимацию
        wrap.classList.add("shake");
    }

    function updateEmailState() {
        const valid = !emailProblem();
        document.getElementById("email-field").classList.toggle("is-valid", valid);
        order.classList.toggle("is-happy", valid);
        if (valid) showProblem(email, "");
    }

    email.addEventListener("input", updateEmailState);
    email.addEventListener("blur", () => {
        if (email.value.trim()) showProblem(email, emailProblem());
    });
    details.addEventListener("input", () => {
        if (!detailsProblem()) showProblem(details, "");
    });

    // ---------- Выбор задачи ----------

    form.addEventListener("change", (event) => {
        if (event.target.name === "task") order.dataset.task = event.target.value;
    });
    // Браузер может восстановить прошлый выбор после обновления страницы
    order.dataset.task = form.elements.task.value;
    updateEmailState();

    // ---------- Отправка ----------

    async function sendOrder() {
        if (!ORDER_ENDPOINT) return wait(700);
        const response = await fetch(ORDER_ENDPOINT, {
            method: "POST",
            headers: { Accept: "application/json" },
            body: new FormData(form),
        });
        if (!response.ok) throw new Error(`Сервер ответил ${response.status}`);
    }

    function setSending(sending) {
        submit.disabled = sending;
        submit.firstElementChild.textContent = sending ? "Отправляем…" : "Оформить заказ";
        order.classList.toggle("is-sending", sending);
    }

    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        if (submit.disabled) return;
        formError.textContent = "";

        const problems = [[email, emailProblem()], [details, detailsProblem()]];
        problems.forEach(([field, text]) => showProblem(field, text));
        const wrong = problems.filter(([, text]) => text).map(([field]) => field);
        if (wrong.length) {
            wrong.forEach(shake);
            wrong[0].focus();
            return;
        }

        email.value = email.value.trim();
        setSending(true);
        try {
            await sendOrder();
        } catch (error) {
            console.error(error);
            formError.textContent = "Заказ не отправился. Проверьте интернет и нажмите кнопку ещё раз.";
            return;
        } finally {
            setSending(false);
        }

        document.getElementById("done-email").textContent = email.value;
        document.getElementById("test-note").hidden = Boolean(ORDER_ENDPOINT);
        // Сцена сохраняет высоту, чтобы страница не прыгала, когда форма исчезнет
        const stage = scene.parentElement;
        stage.style.minHeight = `${stage.offsetHeight}px`;
        order.classList.add("is-sent");
        form.hidden = true;
        done.hidden = false;
        document.getElementById("done-title").focus({ preventScroll: true });
        order.scrollIntoView({ block: "nearest" });
    });

    document.getElementById("again").addEventListener("click", () => {
        const savedEmail = email.value;
        form.reset();
        email.value = savedEmail; // почту второй раз вводить не нужно
        order.dataset.task = form.elements.task.value;
        updateEmailState();
        order.classList.remove("is-sent");
        scene.parentElement.style.minHeight = "";
        done.hidden = true;
        form.hidden = false;
        details.focus();
    });
}