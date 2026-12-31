const settings = { start: "08:00", end: "15:00", breakStart: "11:00", breakEnd: "12:00", duration: 20 };
const lecturers = {
  ahmad: { name: "د. أحمد علي", days: ["2027-01-10", "2027-01-11"] },
  sara: { name: "د. سارة محمود", days: ["2027-01-12", "2027-01-13"] },
  mohammad: { name: "د. محمد حسن", days: ["2027-01-14", "2027-01-17"] }
};
const courses = [
  { code: "MIS 231", name: "برمجة صفحات الويب", lecturers: ["ahmad", "sara"] },
  { code: "MIS 232", name: "قواعد البيانات", lecturers: ["sara", "mohammad"] },
  { code: "MIS 331", name: "تحليل وتصميم النظم", lecturers: ["ahmad", "mohammad"] }
];
const STORAGE_KEY = "bookings";
const stepNames = ["المساق", "المحاضر", "اليوم", "الموعد"];
const state = { step: 1, course: null, lecturer: null, day: null, slot: null };
const $ = id => document.getElementById(id);

function loadBookings() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || []; }
  catch { return []; }
}
const isBooked = (lecturer, day, time) =>
  loadBookings().some(b => b.lecturer === lecturer && b.day === day && b.time === time);

const toMin = t => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
const toTime = m => String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");

function generateSlots() {
  const slots = [];
  const bStart = toMin(settings.breakStart), bEnd = toMin(settings.breakEnd);
  let t = toMin(settings.start);
  while (t + settings.duration <= toMin(settings.end)) {
    if (t < bEnd && t + settings.duration > bStart) { t = bEnd; continue; }
    slots.push({ start: t, time: toTime(t) + " - " + toTime(t + settings.duration) });
    t += settings.duration;
  }
  return slots;
}
const freeCount = day => generateSlots().filter(s => !isBooked(state.lecturer, day, s.time)).length;
const formatDate = (day, options) => new Date(day + "T00:00").toLocaleDateString("ar-EG-u-nu-latn", options);

function element(tag, className, text) {
  const el = document.createElement(tag);
  el.className = className;
  if (text) el.textContent = text;
  return el;
}
function goTo(step) {
  state.step = step;
  state.slot = null;
  $("message").hidden = true;
  render();
}
function showMessage(text, type) {
  $("message").textContent = text;
  $("message").className = type;
  $("message").hidden = false;
}
function addCard(badge, title, info, buttonText, onClick) {
  const card = element("article", "card");
  const button = element("button", "btn", buttonText);
  button.addEventListener("click", onClick);
  card.append(element("span", "badge", badge), element("h3", "", title), element("small", "", info), button);
  $("cards").append(card);
}

function render() {
  const { step, course, lecturer, day } = state;
  $("steps").replaceChildren(...stepNames.map((name, i) => {
    const button = element("button", i + 1 === step ? "active" : "", (i + 1) + ". " + name);
    button.disabled = i + 1 > step;
    button.addEventListener("click", () => goTo(i + 1));
    return button;
  }));
  $("title").textContent = ["اختر المساق", "اختر المحاضر", "اختر يوم المناقشة", "اختر موعد المناقشة"][step - 1];
  $("cards").replaceChildren();
  $("cards").hidden = step === 4;
  $("booking").hidden = step !== 4;
  $("back").hidden = step === 1;
  $("back").textContent = ["", "العودة إلى المساقات", "العودة إلى المحاضرين", "العودة إلى الأيام"][step - 1];

  if (step === 1) {
    $("subtitle").textContent = "المساقات المتاحة لمناقشة المشاريع النهائية.";
    courses.forEach(c => addCard(c.code, c.name, c.lecturers.map(id => lecturers[id].name).join("، "),
      "اختيار المساق", () => { state.course = c; goTo(2); }));
  } else if (step === 2) {
    $("subtitle").textContent = "المساق: " + course.name;
    course.lecturers.forEach(id => addCard("محاضر", lecturers[id].name, "عدد أيام المناقشة: " + lecturers[id].days.length,
      "اختيار المحاضر", () => { state.lecturer = id; goTo(3); }));
  } else if (step === 3) {
    $("subtitle").textContent = course.name + "، " + lecturers[lecturer].name;
    lecturers[lecturer].days.forEach(d => {
      const card = element("button", "card day");
      card.append(element("b", "", d), element("strong", "", formatDate(d, { weekday: "long" })),
        element("span", "", freeCount(d) + " فترة متاحة"));
      card.addEventListener("click", () => { state.day = d; goTo(4); });
      $("cards").append(card);
    });
  } else {
    $("subtitle").textContent = course.name + "، " + lecturers[lecturer].name + "، " +
      formatDate(day, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    renderSlots();
  }
}

function renderSlots() {
  $("duration").textContent = settings.duration + " دقيقة لكل فترة";
  $("slots").replaceChildren();
  let breakShown = false;
  generateSlots().forEach(s => {
    if (!breakShown && s.start >= toMin(settings.breakEnd)) {
      $("slots").append(element("div", "break rest", `استراحة من ${settings.breakStart} إلى ${settings.breakEnd}`));
      breakShown = true;
    }
    const booked = isBooked(state.lecturer, state.day, s.time);
    const selected = state.slot === s.time;
    const button = element("button", "slot " + (booked ? "busy" : "free") + (selected ? " selected" : ""));
    const time = element("bdi", "", s.time);
    time.dir = "ltr";
    button.append(time, element("span", "", booked ? "محجوز" : selected ? "مختار" : "متاح"));
    button.disabled = booked;
    button.addEventListener("click", () => {
      state.slot = s.time;
      $("message").hidden = true;
      renderSlots();
    });
    $("slots").append(button);
  });
  $("form").hidden = !state.slot;
  $("empty").hidden = Boolean(state.slot);
  $("chosen").textContent = state.slot || "";
}

const rules = {
  name: v => v.length >= 3 && v.length <= 100 && /^[\u0621-\u0652A-Za-z ]+$/.test(v)
    || "الاسم من 3 إلى 100 حرف، عربي أو إنجليزي دون أرقام.",
  studentId: v => /^[0-9]{10}$/.test(v) || "الرقم الجامعي 10 أرقام فقط.",
  email: v => v.length <= 100 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) && $("email").validity.valid
    || "أدخل بريدًا صحيحًا مثل student@example.com",
  project: v => v.length >= 5 && v.length <= 100 || "عنوان المشروع من 5 إلى 100 حرف."
};

function validateForm() {
  const data = {};
  let valid = true;
  for (const [id, rule] of Object.entries(rules)) {
    const input = $(id);
    if (id !== "studentId") input.value = input.value.trim().replace(/\s+/g, " ");
    const value = input.value;
    const result = value ? rule(value) : "هذا الحقل إلزامي.";
    input.nextElementSibling.textContent = result === true ? "" : result;
    input.setAttribute("aria-invalid", result !== true);
    if (result !== true) valid = false;
    data[id] = value;
  }
  return valid ? data : null;
}

$("form").addEventListener("submit", event => {
  event.preventDefault();
  const data = validateForm();
  if (!data) return showMessage("يرجى تصحيح الحقول المشار إليها.", "bad");

  const { course, lecturer, day, slot } = state;
  if (isBooked(lecturer, day, slot)) {
    state.slot = null;
    renderSlots();
    return showMessage("هذه الفترة حُجزت للتو، اختر فترة أخرى.", "bad");
  }
  try {
    const bookings = loadBookings();
    bookings.push({ ...data, course: course.code, lecturer, day, time: slot });
    localStorage.setItem(STORAGE_KEY, JSON.stringify(bookings));
  } catch {
    return showMessage("تعذر حفظ الحجز في المتصفح.", "bad");
  }
  $("form").reset();
  state.slot = null;
  renderSlots();
  showMessage(`تم تأكيد الحجز بنجاح يا ${data.name}: ${day} من ${slot.replace(" - ", " إلى ")}`, "ok");
});

$("back").addEventListener("click", () => goTo(state.step - 1));
render();
