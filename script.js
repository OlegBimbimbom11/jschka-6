//Исходный массив товаров (каталог). Корзина его не меняет
let goods = [];
let categories = []; //v5.0: названия категорий из os_catalog
let nextProductId = 10; //v5.0: следующий свободный ID товара
let catalogBroken = false; //v5.0: true - сохранённый os_catalog повреждён, не перезаписываем

//Корзина — отдельный массив. Позиция: { productId, quantity }
const cart = [];

//Текущее состояние каталога (применённые фильтры)
let currentCategory = "Все товары";
let priceOrder = ""; //"" — без сортировки, "asc" или "desc"
let searchText = ""; //применённый поисковый запрос
let minPrice = null; //null — нижней границы нет
let maxPrice = null; //null — верхней границы нет

//id выбранного товара (null — товар не выбран)
let selectedId = null;

// Элементы страницы
const productList = document.querySelector("#catalog");
const totalLabel = document.querySelector("#counter");
const filterMessage = document.querySelector("#filter-message");

const categoryButtons = document.querySelector("#category-buttons"); //кнопки строятся из categories
const btnCheapFirst = document.querySelector("#btn-asc");
const btnExpensiveFirst = document.querySelector("#btn-desc");

const searchInput = document.querySelector("#search-input");
const minInput = document.querySelector("#min-price");
const maxInput = document.querySelector("#max-price");
const btnApply = document.querySelector("#btn-apply");
const btnReset = document.querySelector("#btn-reset");

const detailsIdInput = document.querySelector("#details-id");
const btnDetails = document.querySelector("#btn-details");
const detailsInfo = document.querySelector("#details-info");
const btnAdd = document.querySelector("#btn-add");
const detailsMessage = document.querySelector("#details-message");

const cartList = document.querySelector("#cart-list");
const cartSummary = document.querySelector("#cart-summary");
const cartIdInput = document.querySelector("#cart-id");
const btnMinus = document.querySelector("#btn-minus");
const btnPlus = document.querySelector("#btn-plus");
const btnRemove = document.querySelector("#btn-remove");
const btnClear = document.querySelector("#btn-clear");
const cartMessage = document.querySelector("#cart-message");

//Чтение начальных товаров из products.json (нужно только при первом запуске). Возвращает массив или null
async function loadProducts() {
  try {
    const response = await fetch("./products.json");
    if (!response.ok) {
      throw new Error(`Ошибка HTTP: ${response.status}`);
    }
    const data = await response.json();

    if (!Array.isArray(data.goods)) {
      throw new Error("В products.json нет массива goods");
    }
    return data.goods;
  } catch (error) {
    console.error("Ошибка при загрузке JSON:", error);
    productList.textContent = "Не удалось загрузить каталог товаров.";
    return null;
  }
}

//Вспомогательные функции

//Цена формата "85 000 ₽"
function formatPrice(price) {
  return price.toLocaleString("ru-RU") + " ₽";
}

//Показывает сообщение: isError = true - красным, false - зелёным
function setMessage(element, text, isError) {
  element.textContent = text;
  element.classList.toggle("error", isError && text !== "");
  element.classList.toggle("ok", !isError && text !== "");
}

//Ищет товар каталога по id, возвращает объект или null
function findGood(id) {
  for (let i = 0; i < goods.length; i++) {
    if (goods[i].id === id) {
      return goods[i];
    }
  }
  return null;
}

//Ищет позицию корзины по id товара, возвращает индекс или -1
function findCartIndex(id) {
  for (let i = 0; i < cart.length; i++) {
    if (cart[i].productId === id) {
      return i;
    }
  }
  return -1;
}

//Читает id из поля: целое число, если ввод неверный то null
function readId(text) {
  const clean = text.trim();
  if (clean === "") {
    return null;
  }
  const number = Number(clean);
  if (!Number.isInteger(number)) {
    return null;
  }
  return number;
}

//Читает цену из поля: null - поле пустое, NaN - неверный ввод, иначе число
function readPrice(text) {
  const clean = text.replace(/\s/g, "").replace(",", ".");
  if (clean === "") {
    return null; // пустая граница, значит нет ограничения
  }
  const number = Number(clean);
  if (!Number.isFinite(number) || number < 0) {
    return NaN;
  }
  return number;
}

//Каталог: отбор, сортировка, вывод

//1. Отбор: категория + поиск + цена одновременно. Возвращает новый массив
function getFilteredGoods() {
  const matched = [];

  for (let i = 0; i < goods.length; i++) {
    const item = goods[i];
    if (item.isArchived) {
      continue; //архивные товары покупатель не видит
    }

    const categoryOk = currentCategory === "Все товары" || item.category === currentCategory;
    const searchOk = item.name.toLowerCase().includes(searchText); //пустая строка подходит всем
    const minOk = minPrice === null || item.price >= minPrice;
    const maxOk = maxPrice === null || item.price <= maxPrice;

    if (categoryOk && searchOk && minOk && maxOk) {
      matched.push(item);
    }
  }

  return matched;
}

//2. Сортировка: меняет только отобранный список, исходный массив не трогает
function sortByPrice(items) {
  if (priceOrder === "asc") {
    items.sort(function (a, b) {
      return a.price - b.price;
    });
  } else if (priceOrder === "desc") {
    items.sort(function (a, b) {
      return b.price - a.price;
    });
  }

  return items;
}

//3. DOM: выводит список и количество найденных товаров
function renderList(items) {
  let text = "";

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    text += "ID " + item.id + " | " + item.name + " | " + item.category + " | " + formatPrice(item.price) + "\n";
  }

  if (items.length === 0) {
    text = "Товары не найдены";
  }

  productList.textContent = text; //старый текст заменяется целиком
  totalLabel.textContent = "Найдено: " + items.length;
}

//Общий порядок обновления: отбор > сортировка > DOM
function refreshCatalog() {
  const visible = getFilteredGoods();
  const ordered = sortByPrice(visible);
  renderList(ordered);
}

//Подсветка нажатых кнопок
function markActiveButtons() {
  const list = categoryButtons.children;
  for (let i = 0; i < list.length; i++) {
    list[i].classList.toggle("active", list[i].textContent === currentCategory);
  }
  btnCheapFirst.classList.toggle("active", priceOrder === "asc");
  btnExpensiveFirst.classList.toggle("active", priceOrder === "desc");
}

function setCategory(category) {
  currentCategory = category;
  markActiveButtons();
  refreshCatalog();
}

function setPriceOrder(direction) {
  priceOrder = direction;
  markActiveButtons();
  refreshCatalog();
}

//Поиск и фильтр по цене

//Кнопка Применить проверяет поля и после меняет состояние
function applyFilters() {
  const newMin = readPrice(minInput.value);
  const newMax = readPrice(maxInput.value);

  if (Number.isNaN(newMin) || Number.isNaN(newMax)) {
    setMessage(filterMessage, "Цена должна быть неотрицательным числом. Фильтр не применён.", true);
    return;
  }

  if (newMin !== null && newMax !== null && newMin > newMax) {
    setMessage(filterMessage, "Минимальная цена больше максимальной. Фильтр не применён.", true);
    return;
  }

  searchText = searchInput.value.trim().toLowerCase();
  minPrice = newMin;
  maxPrice = newMax;
  setMessage(filterMessage, "", false);
  refreshCatalog();
}

//Кнопка Сбросить фильтры корзина и выбранный товар не меняются
function resetFilters() {
  searchInput.value = "";
  minInput.value = "";
  maxInput.value = "";
  searchText = "";
  minPrice = null;
  maxPrice = null;
  currentCategory = "Все товары";
  priceOrder = "";
  setMessage(filterMessage, "", false);
  markActiveButtons();
  refreshCatalog();
}

//Информация о товаре

function showDetails() {
  const id = readId(detailsIdInput.value);
  let good = id === null ? null : findGood(id);
  if (good !== null && good.isArchived) {
    good = null; //архивный товар покупателю недоступен
  }

  if (good === null) {
    selectedId = null; //неверный id сбрасывает выбор
    detailsInfo.textContent = "Товар не выбран";
    setMessage(detailsMessage, "Товар с таким ID не найден. Введите существующий ID.", true);
    return;
  }

  selectedId = good.id;
  detailsInfo.textContent = "ID " + good.id + " | " + good.name + " | " + good.category + " | " + formatPrice(good.price);
  setMessage(detailsMessage, "", false);
}

//Корзина

//Пересчитывает список и итоги по массиву cart
function refreshCart() {
  let text = "";
  let units = 0;
  let total = 0;

  for (let i = 0; i < cart.length; i++) {
    const position = cart[i];
    const good = findGood(position.productId); //название и цену берём из каталога
    const cost = good.price * position.quantity;

    text += "ID " + good.id + " | " + good.name + " | " + formatPrice(good.price) +
      " × " + position.quantity + " = " + formatPrice(cost) +
      (good.isArchived ? " — недоступен (архив)" : "") + "\n";
    units += position.quantity;
    total += cost;
  }

  if (cart.length === 0) {
    text = "Корзина пуста";
  }

  cartList.textContent = text;
  cartSummary.textContent = "Позиций: " + cart.length + " | Единиц: " + units + " | ИТОГО: " + formatPrice(total);
  navCart.textContent = "Корзина (" + units + ")";
  refreshCheckoutIfOpen(); //если открыта форма заказа, обновляем и её
}

function addToCart() {
  const good = selectedId === null ? null : findGood(selectedId);

  if (good === null) {
    setMessage(detailsMessage, "Сначала выберите товар кнопкой «Подробнее».", true);
    return;
  }

  if (good.isArchived) {
    setMessage(detailsMessage, "Товар в архиве и недоступен для покупки.", true);
    return;
  }

  const index = findCartIndex(good.id);
  if (index === -1) {
    cart.push({ productId: good.id, quantity: 1 }); //новая позиция
  } else {
    cart[index].quantity++; //повторный товар только +1, строка не дублируется
  }

  cartIdInput.value = good.id;
  setMessage(detailsMessage, "«" + good.name + "» добавлен в корзину.", false);
  setMessage(cartMessage, "", false);
  persistCart();
  refreshCart();
}

//Находит позицию корзины по id из поля, при ошибке показывает сообщение и возвращает -1
function findPositionFromInput() {
  const id = readId(cartIdInput.value);

  if (id === null) {
    setMessage(cartMessage, "Введите ID позиции корзины (целое число).", true);
    return -1;
  }

  const index = findCartIndex(id);
  if (index === -1) {
    setMessage(cartMessage, "В корзине нет товара с ID " + id + ".", true);
  }
  return index;
}

function increaseQuantity() {
  const index = findPositionFromInput();
  if (index === -1) {
    return;
  }

  cart[index].quantity++;
  setMessage(cartMessage, "", false);
  persistCart();
  refreshCart();
}

function decreaseQuantity() {
  const index = findPositionFromInput();
  if (index === -1) {
    return;
  }

  if (cart[index].quantity === 1) {
    cart.splice(index, 1); //при количестве 1 позиция удаляется
  } else {
    cart[index].quantity--;
  }

  setMessage(cartMessage, "", false);
  persistCart();
  refreshCart();
}

function removePosition() {
  const index = findPositionFromInput();
  if (index === -1) {
    return;
  }

  cart.splice(index, 1);
  setMessage(cartMessage, "", false);
  persistCart();
  refreshCart();
}

function clearCart() {
  cart.length = 0; //каталог и фильтры не затрагиваются
  setMessage(cartMessage, "", false);
  persistCart();
  refreshCart();
}

//Обработчики кликов

btnCheapFirst.addEventListener("click", function () {
  setPriceOrder("asc");
});

btnExpensiveFirst.addEventListener("click", function () {
  setPriceOrder("desc");
});

btnApply.addEventListener("click", applyFilters);
btnReset.addEventListener("click", resetFilters);
btnDetails.addEventListener("click", showDetails);
btnAdd.addEventListener("click", addToCart);
btnPlus.addEventListener("click", increaseQuantity);
btnMinus.addEventListener("click", decreaseQuantity);
btnRemove.addEventListener("click", removePosition);
btnClear.addEventListener("click", clearCart);

//v3.0: разделы, профиль, заказы, localStorage

//Ключи localStorage
const KEY_PROFILE = "os_profile";
const KEY_CART = "os_cart";
const KEY_ORDERS = "os_orders";

const GOOGLE_CLIENT_ID = "938559387227-v6n2htkm2ct3fppcl591gtjv3ssmjird.apps.googleusercontent.com";
const googleMessage = document.querySelector("#google-message");

const PAYMENT_METHODS = ["Debit", "Credit"];
const ORDER_STATUS = "DEMO_CREATED";

//Состояние v3.0
let profile = null; //{ name, email } или null, если профиля нет
let isLoggedIn = false; //временное состояние входа, в localStorage НЕ сохраняется
let orders = []; //массив заказов
let ordersBroken = false; //true, если сохранённые заказы повреждены: их нельзя перезаписывать
let catalogLoaded = false; //true, если products.json загружен

//Элементы страницы
const sectionCatalog = document.querySelector("#section-catalog");
const sectionCart = document.querySelector("#section-cart");
const sectionAccount = document.querySelector("#section-account");
const sectionHistory = document.querySelector("#section-history");

const navUserStatus = document.querySelector("#nav-user-status");
const navCatalog = document.querySelector("#nav-catalog");
const navCart = document.querySelector("#nav-cart");
const navAccount = document.querySelector("#nav-account");
const navHistory = document.querySelector("#nav-history");
const sectionBank = document.querySelector("#section-bank");
const navBank = document.querySelector("#nav-bank");

const guestBox = document.querySelector("#guest-box");
const userBox = document.querySelector("#user-box");
const registerForm = document.querySelector("#register-form");
const regNameInput = document.querySelector("#reg-name");
const regEmailInput = document.querySelector("#reg-email");
const registerMessage = document.querySelector("#register-message");
const loginForm = document.querySelector("#login-form");
const loginEmailInput = document.querySelector("#login-email");
const loginMessage = document.querySelector("#login-message");
const userInfo = document.querySelector("#user-info");
const userOrdersCount = document.querySelector("#user-orders-count");
const btnLogout = document.querySelector("#btn-logout");

const btnCheckout = document.querySelector("#btn-checkout");
const btnGoLogin = document.querySelector("#btn-go-login");
const checkoutMessage = document.querySelector("#checkout-message");
const checkoutForm = document.querySelector("#checkout-form");
const checkoutItems = document.querySelector("#checkout-items");
const checkoutTotal = document.querySelector("#checkout-total");
const recipientInput = document.querySelector("#recipient-name");
const addressInput = document.querySelector("#delivery-address");
const btnBack = document.querySelector("#btn-back");

const historyList = document.querySelector("#history-list");
const storageMessage = document.querySelector("#storage-message");

//Хранение: localStorage + JSON

//Записывает данные в localStorage как JSON-строку. true - успех, false - ошибка
function saveToStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    return false;
  }
}

//Читает данные. Возвращает { status: "empty" | "ok" | "broken", value }
function readFromStorage(key) {
  let text;
  try {
    text = localStorage.getItem(key);
  } catch (error) {
    return { status: "broken", value: null };
  }

  if (text === null) {
    return { status: "empty", value: null }; //записи ещё нет
  }

  try {
    return { status: "ok", value: JSON.parse(text) };
  } catch (error) {
    return { status: "broken", value: null }; //испорченный JSON
  }
}

//Проверки данных

function isValidProfile(value) {
  return value !== null && typeof value === "object" &&
    typeof value.name === "string" && typeof value.email === "string";
}

//Позиция корзины: ID есть в каталоге, количество — целое положительное число
function isValidCartPosition(position) {
  return position !== null && typeof position === "object" &&
    Number.isInteger(position.productId) && findGood(position.productId) !== null &&
    Number.isInteger(position.quantity) && position.quantity > 0;
}

function isValidOrder(value) {
  return value !== null && typeof value === "object" &&
    Number.isInteger(value.id) && typeof value.userEmail === "string" &&
    Array.isArray(value.items) && typeof value.total === "number";
}

//Все ли позиции корзины корректны?
function isCartValid() {
  for (let i = 0; i < cart.length; i++) {
    if (!isValidCartPosition(cart[i])) {
      return false;
    }
  }
  return true;
}

//Заново считает итог корзины по исходным ценам каталога
function calculateCartTotal() {
  let total = 0;
  for (let i = 0; i < cart.length; i++) {
    const good = findGood(cart[i].productId);
    total += good.price * cart[i].quantity;
  }
  return total;
}

//Следующий id заказа больше всех сохранённых
function getNextOrderId() {
  let maxId = 0;
  for (let i = 0; i < orders.length; i++) {
    if (orders[i].id > maxId) {
      maxId = orders[i].id;
    }
  }
  return maxId + 1;
}

//Заказы текущего профиля, новые сверху
function getUserOrders() {
  const result = [];
  for (let i = 0; i < orders.length; i++) {
    if (profile !== null && orders[i].userEmail === profile.email) {
      result.push(orders[i]);
    }
  }
  result.sort(function (a, b) {
    return b.id - a.id;
  });
  return result;
}

//Загрузка сохранённых данных при запуске

function loadSavedData() {
  const problems = [];

  //Профиль
  const savedProfile = readFromStorage(KEY_PROFILE);
  if (savedProfile.status === "ok" && isValidProfile(savedProfile.value)) {
    profile = savedProfile.value;
  } else if (savedProfile.status !== "empty") {
    problems.push("профиль");
  }

  //Корзина: восстанавливаем только после загрузки каталога (нужна проверка ID); неверные позиции пропускаем
  const savedCart = readFromStorage(KEY_CART);
  if (!catalogLoaded) {
    //каталог не загрузился: корзину не трогаем, чтобы не затереть сохранённое
  } else if (savedCart.status === "ok" && Array.isArray(savedCart.value)) {
    for (let i = 0; i < savedCart.value.length; i++) {
      if (isValidCartPosition(savedCart.value[i])) {
        cart.push({ productId: savedCart.value[i].productId, quantity: savedCart.value[i].quantity });
      } else {
        problems.push("позиция корзины");
      }
    }
  } else if (savedCart.status !== "empty") {
    problems.push("корзина");
  }

  //Заказы: при любой проблеме запрещаем перезапись, чтобы не уничтожить сохранённое
  const savedOrders = readFromStorage(KEY_ORDERS);
  if (savedOrders.status === "ok" && Array.isArray(savedOrders.value)) {
    for (let i = 0; i < savedOrders.value.length; i++) {
      if (isValidOrder(savedOrders.value[i])) {
        orders.push(savedOrders.value[i]);
      } else {
        ordersBroken = true;
      }
    }
  } else if (savedOrders.status !== "empty") {
    ordersBroken = true;
  }
  if (ordersBroken) {
    problems.push("история заказов");
  }

  //Банк: пустая запись допустима (счета создаются при первом входе), повреждённую не перезаписываем
  const savedBank = readFromStorage(KEY_BANK);
  if (savedBank.status === "ok" && isValidBank(savedBank.value)) {
    bank = savedBank.value;
  } else if (savedBank.status !== "empty") {
    bankBroken = true;
    problems.push("банковские счета");
  }

  //v5.0: стадии обработки заказов
  const savedAdmin = readFromStorage(KEY_ORDER_ADMIN);
  if (savedAdmin.status === "ok" && isValidOrderAdmin(savedAdmin.value)) {
    orderAdmin = savedAdmin.value;
  } else if (savedAdmin.status !== "empty") {
    orderAdminBroken = true;
    problems.push("стадии заказов");
  }
  if (catalogBroken) {
    problems.push("каталог товаров");
  }

  if (problems.length > 0) {
    let text = "Часть сохранённых данных повреждена (" + problems.join(", ") + ").";
    if (ordersBroken) {
      text += " Сохранённые заказы не изменены; новые заказы временно отключены.";
    }
    if (bankBroken) {
      text += " Банковское состояние не изменено; банковские операции отключены.";
    }
    if (catalogBroken) {
      text += " Сохранённый каталог не изменён; каталог и редактирование товаров отключены.";
    }
    if (orderAdminBroken) {
      text += " Стадии заказов не изменены; их редактирование отключено.";
    }
    setMessage(storageMessage, text, true);
  }
}

//Сохраняет корзину после операции; при ошибке показывает сообщение
function persistCart() {
  if (!catalogLoaded) {
    return; //без каталога корзину не сохраняем
  }
  if (!saveToStorage(KEY_CART, cart)) {
    setMessage(cartMessage, "Не удалось сохранить корзину в браузере.", true);
  }
}

//Разделы страницы

const sections = { catalog: sectionCatalog, cart: sectionCart, account: sectionAccount, bank: sectionBank, history: sectionHistory };
const navButtons = { catalog: navCatalog, cart: navCart, account: navAccount, bank: navBank, history: navHistory };

//Показывает один раздел, остальные скрывает. Корзина и данные при этом не трогаются
function showSection(name) {
  if ((name === "history" || name === "bank") && !isLoggedIn) {
    name = "account"; // история и банк доступны только после входа
  }
  if (name.indexOf("admin") === 0 && !isAdmin) {
    name = "account"; //админ-разделы только в режиме администратора
  }

  for (const key in sections) {
    sections[key].hidden = key !== name;
    navButtons[key].classList.toggle("active", key === name);
  }
}

//Личный кабинет

function refreshAccount() {
  guestBox.hidden = isLoggedIn;
  userBox.hidden = !isLoggedIn;
  navHistory.hidden = !isLoggedIn;
  navBank.hidden = !isLoggedIn;
  navUserStatus.textContent = isLoggedIn ? "Пользователь: " + profile.name : "Гость";

  if (isLoggedIn) {
    const count = getUserOrders().length; //счётчик считается по массиву orders
    userInfo.textContent = "Имя: " + profile.name + "\nEmail: " + profile.email;
    userOrdersCount.textContent = count === 0 ? "У вас пока нет заказов" : "Оформлено заказов: " + count;
  }

  renderHistory();
  refreshBank();
  renderAdmin();
}

function handleRegister(event) {
  event.preventDefault(); //страница не перезагружается

  if (profile !== null) {
    setMessage(registerMessage, "Профиль уже создан. Профиль не перезаписан: выполните вход.", true);
    return;
  }

  const name = regNameInput.value.trim();
  const email = regEmailInput.value.trim().toLowerCase();

  if (name.length < 2) {
    setMessage(registerMessage, "Имя должно содержать не менее 2 символов.", true);
    return;
  }

  if (email === "" || !regEmailInput.checkValidity()) {
    setMessage(registerMessage, "Введите email в правильном формате, например student@example.com.", true);
    return;
  }

  const newProfile = { name: name, email: email };
  if (!saveToStorage(KEY_PROFILE, newProfile)) {
    setMessage(registerMessage, "Не удалось сохранить профиль в браузере.", true);
    return;
  }

  profile = newProfile;
  isLoggedIn = true; //после регистрации сразу открываем кабинет
  prepareBank();
  regNameInput.value = "";
  regEmailInput.value = "";
  setMessage(registerMessage, "", false);
  refreshAccount();
  showSection("account");
}

// Декодирует payload из JWT-токена Google с поддержкой кириллицы
function parseJwt(token) {
  const base64Url = token.split(".")[1];
  const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
  const jsonPayload = decodeURIComponent(
    atob(base64)
      .split("")
      .map(function (c) {
        return "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2);
      })
      .join("")
  );
  return JSON.parse(jsonPayload);
}

// Колбэк при успешном выборе аккаунта Google
function handleGoogleCredentialResponse(response) {
  try {
    const payload = parseJwt(response.credential);
    const email = (payload.email || "").trim().toLowerCase();
    const name = (payload.name || email.split("@")[0] || "Пользователь").trim();

    if (email === "") {
      setMessage(googleMessage, "Google не передал email.", true);
      return;
    }

    // Если профиль в localStorage уже есть, но с другим email — защищаем от перезаписи (как в твоём handleRegister)
    if (profile !== null && profile.email !== email) {
      setMessage(
        googleMessage,
        "Профиль уже создан (" + profile.email + "). Профиль не перезаписан.",
        true
      );
      return;
    }

    // Если профиля ещё нет — регистрируем и сохраняем в localStorage
    if (profile === null) {
      const newProfile = { name: name, email: email };
      if (!saveToStorage(KEY_PROFILE, newProfile)) {
        setMessage(googleMessage, "Не удалось сохранить профиль в браузере.", true);
        return;
      }
      profile = newProfile;
    }

    isLoggedIn = true;
    prepareBank();
    setMessage(googleMessage, "", false);
    setMessage(registerMessage, "", false);
    setMessage(loginMessage, "", false);
    refreshAccount();
    showSection("account");
  } catch (error) {
    console.error("Ошибка Google авторизации:", error);
    setMessage(googleMessage, "Не удалось обработать ответ от Google.", true);
  }
}

// Инициализация кнопки Google Identity Services
let googleAuthInitialized = false;

// Отрисовка кнопки Google
function initGoogleAuth() {
  if (googleAuthInitialized) {
    return;
  }

  const container = document.querySelector("#google-btn-container");
  if (!container) {
    return;
  }

  // Если библиотека Google ещё не догрузилась — ждём 200 мс и пробуем снова
  if (typeof google === "undefined" || !google.accounts || !google.accounts.id) {
    setTimeout(initGoogleAuth, 200);
    return;
  }

  googleAuthInitialized = true;

  google.accounts.id.initialize({
    client_id: GOOGLE_CLIENT_ID,
    callback: handleGoogleCredentialResponse
  });

  google.accounts.id.renderButton(container, {
    theme: "filled_black",
    size: "large",
    text: "signup_with",
    shape: "pill",
    locale: "ru"
  });
}

function handleLogin(event) {
  event.preventDefault();

  const email = loginEmailInput.value.trim().toLowerCase();

  if (profile === null || email === "" || email !== profile.email) {
    setMessage(loginMessage, "Профиль не найден", true);
    return;
  }

  isLoggedIn = true;
  prepareBank();
  loginEmailInput.value = "";
  setMessage(loginMessage, "", false);
  setMessage(registerMessage, "", false);
  refreshAccount();
  showSection("account");
}

function logout() {
  isLoggedIn = false;
  isAdmin = false; //выход сбрасывает режим администратора
  closeCheckout();
  clearBankMessages();
  setMessage(checkoutMessage, "", false);
  btnGoLogin.hidden = true;
  refreshAccount(); //скрывает кабинет и историю
  showSection("account");
}

//Оформление заказа

function setCheckoutMessage(text, isError, showLoginButton) {
  setMessage(checkoutMessage, text, isError);
  btnGoLogin.hidden = !showLoginButton;
}

//Список позиций и предварительный итог в форме
function refreshCheckoutSummary() {
  let text = "";
  for (let i = 0; i < cart.length; i++) {
    const good = findGood(cart[i].productId);
    text += good.name + " × " + cart[i].quantity + " по " + formatPrice(good.price) +
      " = " + formatPrice(good.price * cart[i].quantity) + "\n";
  }
  checkoutItems.textContent = text;
  checkoutTotal.textContent = "Предварительный итог: " + formatPrice(calculateCartTotal());
}

//Если форма открыта, а корзину изменили, то обновляем состав. пустая корзина закрывает форму
function refreshCheckoutIfOpen() {
  if (checkoutForm.hidden) {
    return;
  }
  if (cart.length === 0) {
    closeCheckout();
  } else {
    refreshCheckoutSummary();
  }
}

function closeCheckout() {
  checkoutForm.hidden = true;
}

function openCheckout() {
  setCheckoutMessage("", false, false);

  if (cart.length === 0) {
    closeCheckout();
    setCheckoutMessage("Добавьте товары в корзину", true, false);
    return;
  }

  if (!isLoggedIn) {
    closeCheckout();
    setCheckoutMessage("Для оформления заказа выполните учебный вход.", true, true);
    return;
  }

  if (ordersBroken) {
    closeCheckout();
    setCheckoutMessage("История заказов повреждена: оформление отключено, чтобы не потерять данные.", true, false);
    return;
  }

  const archivedNames = getArchivedCartNames();
  if (archivedNames.length > 0) {
    closeCheckout();
    setCheckoutMessage("В корзине есть недоступные (архивные) товары: " + archivedNames.join(", ") + ". Удалите позиции или дождитесь восстановления товара.", true, false);
    return;
  }

  if (recipientInput.value.trim() === "") {
    recipientInput.value = profile.name; //имя берём из профиля
  }
  refreshCheckoutSummary();
  checkoutForm.hidden = false;
}

//Выбранный способ оплаты или null
function getSelectedPayment() {
  const checked = document.querySelector('input[name="payment"]:checked');
  return checked === null ? null : checked.value;
}

function clearCheckoutFields() {
  recipientInput.value = "";
  addressInput.value = "";
  const checked = document.querySelector('input[name="payment"]:checked');
  if (checked !== null) {
    checked.checked = false;
  }
}

function handleCheckoutSubmit(event) {
  event.preventDefault(); //страница не перезагружается ни при ошибке, ни при успехе

  //Состояние входа, заказов и корзины
  if (!isLoggedIn) {
    setCheckoutMessage("Для оформления заказа выполните учебный вход.", true, true);
    return;
  }
  if (ordersBroken) {
    setCheckoutMessage("История заказов повреждена: оформление отключено, чтобы не потерять данные.", true, false);
    return;
  }
  if (cart.length === 0) {
    setCheckoutMessage("Добавьте товары в корзину", true, false);
    return;
  }
  if (!isCartValid()) {
    setCheckoutMessage("В корзине есть неверная позиция (ID не найден или количество не целое положительное).", true, false);
    return;
  }

  const archivedNames = getArchivedCartNames();
  if (archivedNames.length > 0) {
    setCheckoutMessage("Заказ не создан: в корзине есть недоступные (архивные) товары: " + archivedNames.join(", ") + ".", true, false);
    return;
  }

  //Поля формы
  const recipient = recipientInput.value.trim();
  const address = addressInput.value.trim();
  const payment = getSelectedPayment();

  if (recipient.length < 2) {
    setCheckoutMessage("Имя получателя: не менее 2 символов.", true, false);
    return;
  }
  if (address.length < 5) {
    setCheckoutMessage("Адрес доставки: не менее 5 символов.", true, false);
    return;
  }
  if (payment === null || !PAYMENT_METHODS.includes(payment)) {
    setCheckoutMessage("Выберите способ оплаты: Debit или Credit.", true, false);
    return;
  }

  //Фиксируем позиции заказа по ценам каталога на момент оформления
  const items = [];
  for (let i = 0; i < cart.length; i++) {
    const good = findGood(cart[i].productId);
    items.push({ productId: good.id, name: good.name, price: good.price, quantity: cart[i].quantity });
  }
  const order = {
    id: getNextOrderId(),
    createdAt: new Date().toISOString(),
    userEmail: profile.email,
    items: items,
    total: calculateCartTotal(),
    paymentMethod: payment,
    status: ORDER_STATUS
  };

  //Сначала сохраняем историю, и только после успеха очищаем корзину
  const newOrders = orders.concat([order]);
  if (!saveToStorage(KEY_ORDERS, newOrders)) {
    setCheckoutMessage("Не удалось сохранить заказ. Корзина не очищена.", true, false);
    return;
  }
  orders = newOrders;

  cart.length = 0;
  const cartSaved = saveToStorage(KEY_CART, cart);

  clearCheckoutFields();
  closeCheckout();
  setMessage(cartMessage, cartSaved ? "" : "Не удалось сохранить пустую корзину в браузере.", !cartSaved);
  refreshCart();
  refreshAccount();
  setCheckoutMessage("Заказ №" + order.id + " на " + formatPrice(order.total) +
    ". Учебный заказ создан. Оплата не выполнялась.", false, false);
}

//История заказов

function renderHistory() {
  historyList.textContent = "";

  if (!isLoggedIn) {
    return;//гость историю не видит
  }

  const userOrders = getUserOrders();
  if (userOrders.length === 0) {
    historyList.textContent = "Заказов пока нет";
    return;
  }

  for (let i = 0; i < userOrders.length; i++) {
    const order = userOrders[i];
    const date = new Date(order.createdAt);
    const dateText = Number.isNaN(date.getTime()) ? String(order.createdAt) : date.toLocaleString("ru-RU");

    let text = "Заказ №" + order.id + "\nДата: " + dateText + "\nТовары:\n";
    for (let j = 0; j < order.items.length; j++) {
      const item = order.items[j];
      text += "• " + item.name + " × " + item.quantity + " по " + formatPrice(item.price) + "\n";
    }
    text += "Итого: " + formatPrice(order.total) + "\nОплата: " + order.paymentMethod + "\nСтатус: " + getOrderStatus(order);

    const block = document.createElement("div"); //новый элемент для каждого заказа
    block.className = "order";
    block.textContent = text;

    //v4.0: кнопка оплаты только у неоплаченного заказа
    if (!bankBroken && !isOrderPaid(order.id)) {
      const payButton = document.createElement("button");
      payButton.type = "button";
      payButton.textContent = "Оплатить";
      payButton.addEventListener("click", function () {
        payOrder(order.id);
      });
      block.appendChild(payButton);
    }
    historyList.appendChild(block);
  }
}

//Обработчики v3.0

navCatalog.addEventListener("click", function () {
  showSection("catalog");
});

navCart.addEventListener("click", function () {
  showSection("cart");
});

navAccount.addEventListener("click", function () {
  showSection("account");
});

navHistory.addEventListener("click", function () {
  showSection("history");
});

registerForm.addEventListener("submit", handleRegister);
loginForm.addEventListener("submit", handleLogin);
btnLogout.addEventListener("click", logout);

btnCheckout.addEventListener("click", openCheckout);
checkoutForm.addEventListener("submit", handleCheckoutSubmit);

btnBack.addEventListener("click", function () {
  closeCheckout();
  setCheckoutMessage("", false, false);
});

btnGoLogin.addEventListener("click", function () {
  showSection("account");
});

//v4.0: Банк (Debit / Credit) и оплата заказов

const KEY_BANK = "os_bank";
const START_DEBIT = 10000;
const CREDIT_LIMIT = 30000;
const INTEREST_PERCENT = 10;
const TRANSACTION_TYPES = ["TOP_UP", "CREDIT_TO_DEBIT", "DEBIT_TO_CREDIT", "PAYMENT_DEBIT", "PAYMENT_CREDIT"];

//Банковское состояние: { userEmail, debitBalance, creditLimit, creditDebt, transactions }
let bank = null;//null - счетов ещё нет (создаются при первом входе)
let bankBroken = false;//true - сохранённое состояние повреждено или чужое. счета не трогаем

//Элементы страницы
const bankGuestNote = document.querySelector("#bank-guest-note");
const btnBankLogin = document.querySelector("#btn-bank-login");
const debitBalanceLabel = document.querySelector("#debit-balance");
const creditInfo = document.querySelector("#credit-info");
const bankOrders = document.querySelector("#bank-orders");
const bankHistory = document.querySelector("#bank-history");
const historyMessage = document.querySelector("#history-message");

const topupForm = document.querySelector("#topup-form");
const topupInput = document.querySelector("#topup-amount");
const topupMessage = document.querySelector("#topup-message");
const borrowForm = document.querySelector("#borrow-form");
const borrowInput = document.querySelector("#borrow-amount");
const borrowMessage = document.querySelector("#borrow-message");
const repayForm = document.querySelector("#repay-form");
const repayInput = document.querySelector("#repay-amount");
const repayMessage = document.querySelector("#repay-message");

//Проверки сохранённых данных

function isValidTransaction(tx) {
  return tx !== null && typeof tx === "object" &&
    Number.isInteger(tx.id) && tx.id > 0 && typeof tx.createdAt === "string" &&
    TRANSACTION_TYPES.includes(tx.type) &&
    Number.isSafeInteger(tx.amount) && tx.amount > 0 &&
    Number.isSafeInteger(tx.interest) && tx.interest >= 0 &&
    (tx.orderId === null || Number.isInteger(tx.orderId)) &&
    Number.isSafeInteger(tx.debitAfter) && tx.debitAfter >= 0 &&
    Number.isSafeInteger(tx.debtAfter) && tx.debtAfter >= 0;
}

//Целостность: Debit >= 0, 0 <= долг <= лимит
function isValidBank(value) {
  if (value === null || typeof value !== "object" || typeof value.userEmail !== "string") {
    return false;
  }
  if (!Number.isSafeInteger(value.debitBalance) || value.debitBalance < 0) {
    return false;
  }
  if (!Number.isSafeInteger(value.creditLimit) || value.creditLimit <= 0) {
    return false;
  }
  if (!Number.isSafeInteger(value.creditDebt) || value.creditDebt < 0 || value.creditDebt > value.creditLimit) {
    return false;
  }
  if (!Array.isArray(value.transactions)) {
    return false;
  }
  for (let i = 0; i < value.transactions.length; i++) {
    if (!isValidTransaction(value.transactions[i])) {
      return false;
    }
  }
  return true;
}

//Расчёты

//Читает сумму из поля: только целое положительное число рублей в противном случае null
function readAmount(text) {
  const clean = text.trim();
  if (!/^[1-9][0-9]*$/.test(clean)) {
    return null; //пусто, 0, минус, дробь, буквы, Infinity, 1e3
  }
  const number = Number(clean);
  return Number.isSafeInteger(number) ? number : null;
}

//Проценты за использование кредита: 10% от суммы, округление до рубля
function calculateInterest(amount) {
  return Math.round(amount * INTEREST_PERCENT / 100);
}

//Доступный кредит всегда вычисляется, отдельно не хранится
function getAvailableCredit(state) {
  return state.creditLimit - state.creditDebt;
}

function getNextTransactionId(state) {
  let maxId = 0;
  for (let i = 0; i < state.transactions.length; i++) {
    if (state.transactions[i].id > maxId) {
      maxId = state.transactions[i].id;
    }
  }
  return maxId + 1;
}

//Собирает новое состояние (старое не меняется, пока оно не сохранено)
function buildBank(debit, debt, type, amount, interest, orderId) {
  const transaction = {
    id: getNextTransactionId(bank),
    createdAt: new Date().toISOString(),
    type: type,
    amount: amount,
    interest: interest,
    orderId: orderId,
    debitAfter: debit,
    debtAfter: debt
  };
  return {
    userEmail: bank.userEmail,
    debitBalance: debit,
    creditLimit: bank.creditLimit,
    creditDebt: debt,
    transactions: bank.transactions.concat([transaction])
  };
}

//Счета, вход и сообщения

//Сообщение рядом с формой. showLogin показывает кнопку «Перейти ко входу»
function makeReporter(element) {
  return function (text, isError, showLogin) {
    setMessage(element, text, isError);
    btnBankLogin.hidden = !showLogin;
  };
}

function clearBankMessages() {
  setMessage(topupMessage, "", false);
  setMessage(borrowMessage, "", false);
  setMessage(repayMessage, "", false);
  setMessage(historyMessage, "", false);
  btnBankLogin.hidden = true;
}

//Общая проверка перед любой банковской операцией это проверка входа, целостности данных, владелец счетов
function canUseBank(report) {
  if (!isLoggedIn || profile === null) {
    report("Для банковских операций выполните учебный вход.", true, true);
    return false;
  }
  if (bankBroken) {
    report("Банковские данные повреждены: операции отключены, чтобы не потерять счета.", true, false);
    return false;
  }
  if (bank === null || bank.userEmail !== profile.email) {
    report("Банковские счета недоступны для этого профиля.", true, false);
    return false;
  }
  return true;
}

//При учебном входе создаём стартовое состояние один раз, иначе оставляем сохранённое
function prepareBank() {
  clearBankMessages();
  if (bankBroken) {
    return;
  }
  if (bank !== null) {
    if (bank.userEmail !== profile.email) {
      bankBroken = true;
      setMessage(storageMessage, "Банковские счета принадлежат другому email. Они не изменены; банковские операции отключены.", true);
    }
    return;
  }

  const startBank = {
    userEmail: profile.email,
    debitBalance: START_DEBIT,
    creditLimit: CREDIT_LIMIT,
    creditDebt: 0,
    transactions: []
  };
  if (!saveToStorage(KEY_BANK, startBank)) {
    setMessage(storageMessage, "Не удалось создать банковские счета в браузере.", true);
    return;
  }
  bank = startBank;
}

//Сохраняет новое состояние одной записью. Возвращает "" при успехе или текст ошибки
//Память обновляется только после успешной записи
function commitBank(newBank) {
  if (!isValidBank(newBank)) {
    return "Операция нарушает ограничения счетов. Счета не изменены.";
  }
  if (!saveToStorage(KEY_BANK, newBank)) {
    return "Не удалось сохранить банковское состояние. Счета не изменены.";
  }
  bank = newBank;
  return "";
}

function finishBankOperation(report, newBank, okText, input) {
  const error = commitBank(newBank);
  if (error !== "") {
    report(error, true, false);
    return;
  }
  if (input !== null) {
    input.value = "";
  }
  report(okText, false, false);
  refreshBank();
  renderHistory();
  renderAdmin(); //оплата обновляет заказы и аналитику админ-панели
}

//Вывод раздела Банк

const TYPE_LABELS = {
  TOP_UP: "пополнение Debit",
  CREDIT_TO_DEBIT: "перевод Credit → Debit",
  DEBIT_TO_CREDIT: "погашение Debit → Credit",
  PAYMENT_DEBIT: "оплата заказа с Debit",
  PAYMENT_CREDIT: "оплата заказа в кредит"
};

function refreshBank() {
  const ready = isLoggedIn && !bankBroken && bank !== null && profile !== null && bank.userEmail === profile.email;

  if (!isLoggedIn) {
    bankGuestNote.textContent = "Для банковских операций выполните учебный вход.";
  } else if (bankBroken) {
    bankGuestNote.textContent = "Банковские данные повреждены: операции отключены.";
  } else if (!ready) {
    bankGuestNote.textContent = "Банковские счета недоступны для этого профиля.";
  }
  bankGuestNote.hidden = ready;

  if (!ready) {
    debitBalanceLabel.textContent = "Баланс: —";
    creditInfo.textContent = "Кредитный лимит: —\nЗадолженность: —\nДоступный кредит: —";
    bankOrders.textContent = "";
    bankHistory.textContent = "";
    return;
  }

  debitBalanceLabel.textContent = "Баланс: " + formatPrice(bank.debitBalance);
  creditInfo.textContent = "Кредитный лимит: " + formatPrice(bank.creditLimit) +
    "\nЗадолженность: " + formatPrice(bank.creditDebt) +
    "\nДоступный кредит: " + formatPrice(getAvailableCredit(bank));

  const userOrders = getUserOrders().reverse();//по возрастанию номера
  let ordersText = "";
  for (let i = 0; i < userOrders.length; i++) {
    ordersText += (i > 0 ? " • " : "") + "№" + userOrders[i].id + " " + getOrderStatus(userOrders[i]);
  }
  bankOrders.textContent = userOrders.length === 0 ? "Заказов пока нет" : ordersText;

  if (bank.transactions.length === 0) {
    bankHistory.textContent = "Операций пока нет";
    return;
  }
  let text = "";
  for (let i = bank.transactions.length - 1; i >= 0; i--) { //от новых к старым
    const tx = bank.transactions[i];
    const date = new Date(tx.createdAt);
    const dateText = Number.isNaN(date.getTime()) ? tx.createdAt : date.toLocaleString("ru-RU");
    text += "№" + tx.id + " • " + tx.type + " (" + TYPE_LABELS[tx.type] + ") • " + formatPrice(tx.amount) +
      " • проценты " + formatPrice(tx.interest) +
      (tx.orderId === null ? "" : " • заказ №" + tx.orderId) +
      " • Debit после: " + formatPrice(tx.debitAfter) + " • долг после: " + formatPrice(tx.debtAfter) +
      " • " + dateText + "\n";
  }
  bankHistory.textContent = text;
}

//Операции со счетами

//Пополнение Debit
function handleTopUp(event) {
  event.preventDefault();
  clearBankMessages(); //убираем прежние сообщения
  const report = makeReporter(topupMessage);
  if (!canUseBank(report)) {
    return;
  }

  const amount = readAmount(topupInput.value);
  if (amount === null) {
    report("Введите целое положительное число рублей, например 500 или 2500.", true, false);
    return;
  }
  const newDebit = bank.debitBalance + amount;
  if (!Number.isSafeInteger(newDebit)) {
    report("Слишком большая сумма.", true, false);
    return;
  }

  const newBank = buildBank(newDebit, bank.creditDebt, "TOP_UP", amount, 0, null);
  finishBankOperation(report, newBank, "Debit пополнен на " + formatPrice(amount) + ".", topupInput);
}

//Перевод Credit в Debit. используем кредит, долг растёт на сумму + проценты
function handleBorrow(event) {
  event.preventDefault();
  clearBankMessages(); //убираем прежние сообщения
  const report = makeReporter(borrowMessage);
  if (!canUseBank(report)) {
    return;
  }

  const amount = readAmount(borrowInput.value);
  if (amount === null) {
    report("Введите целое положительное число рублей, например 500 или 2500.", true, false);
    return;
  }
  const interest = calculateInterest(amount);
  const growth = amount + interest;
  const available = getAvailableCredit(bank);
  if (growth > available) {
    report("Недостаточно доступного кредита: нужно " + formatPrice(growth) + " (сумма " + formatPrice(amount) +
      " + проценты " + formatPrice(interest) + "), доступно " + formatPrice(available) + ".", true, false);
    return;
  }
  const newDebit = bank.debitBalance + amount;
  if (!Number.isSafeInteger(newDebit)) {
    report("Слишком большая сумма.", true, false);
    return;
  }

  const newBank = buildBank(newDebit, bank.creditDebt + growth, "CREDIT_TO_DEBIT", amount, interest, null);
  finishBankOperation(report, newBank, "Переведено на Debit " + formatPrice(amount) +
    ". Проценты: " + formatPrice(interest) + ".", borrowInput);
}

//Перевод Debit -> Credit: погашение долга, новые проценты не начисляются
function handleRepay(event) {
  event.preventDefault();
  clearBankMessages(); //убираем прежние сообщения
  const report = makeReporter(repayMessage);
  if (!canUseBank(report)) {
    return;
  }

  if (bank.creditDebt === 0) {
    report("Долга нет: погашение недоступно.", true, false);
    return;
  }
  const amount = readAmount(repayInput.value);
  if (amount === null) {
    report("Введите целое положительное число рублей, например 500 или 2500.", true, false);
    return;
  }
  if (amount > bank.creditDebt) {
    report("Сумма больше долга: долг " + formatPrice(bank.creditDebt) + ".", true, false);
    return;
  }
  if (amount > bank.debitBalance) {
    report("Недостаточно средств на Debit: на счёте " + formatPrice(bank.debitBalance) + ".", true, false);
    return;
  }

  const newBank = buildBank(bank.debitBalance - amount, bank.creditDebt - amount, "DEBIT_TO_CREDIT", amount, 0, null);
  finishBankOperation(report, newBank, "Долг погашен на " + formatPrice(amount) + ".", repayInput);
}

//Оплата заказов

function findOrderById(orderId) {
  for (let i = 0; i < orders.length; i++) {
    if (orders[i].id === orderId) {
      return orders[i];
    }
  }
  return null;
}

//Заказ оплачен, только если в банковской истории есть успешная операция оплаты с его orderId
function isOrderPaid(orderId) {
  if (bank === null) {
    return false;
  }
  for (let i = 0; i < bank.transactions.length; i++) {
    const tx = bank.transactions[i];
    if ((tx.type === "PAYMENT_DEBIT" || tx.type === "PAYMENT_CREDIT") && tx.orderId === orderId) {
      return true;
    }
  }
  return false;
}

//Статус вычисляется по банковской истории и нигде отдельно не хранится
function getOrderStatus(order) {
  if (bankBroken) {
    return "статус оплаты неизвестен";
  }
  return isOrderPaid(order.id) ? "DEMO_PAID" : ORDER_STATUS;
}

//Сумма заказа по сохранённым позициям
function calculateOrderItemsTotal(order) {
  let total = 0;
  for (let i = 0; i < order.items.length; i++) {
    total += order.items[i].price * order.items[i].quantity;
  }
  return total;
}

function payOrder(orderId) {
  clearBankMessages(); //убираем прежние сообщения
  const report = makeReporter(historyMessage);
  if (!canUseBank(report)) {
    return;
  }

  const order = findOrderById(orderId);
  if (order === null || order.userEmail !== profile.email) {
    report("Заказ не найден или принадлежит другому профилю.", true, false);
    return;
  }
  if (isOrderPaid(order.id)) {
    report("Заказ №" + order.id + " уже оплачен. Повторная оплата невозможна.", true, false);
    return;
  }
  if (!PAYMENT_METHODS.includes(order.paymentMethod)) {
    report("У заказа №" + order.id + " недопустимый способ оплаты.", true, false);
    return;
  }

  //Сумма берётся из сохранённого заказа, а не из текста на экране
  const total = order.total;
  if (!Number.isSafeInteger(total) || total <= 0 || total !== calculateOrderItemsTotal(order)) {
    report("Сумма заказа №" + order.id + " повреждена. Оплата отклонена.", true, false);
    return;
  }

  let newBank;
  if (order.paymentMethod === "Debit") {
    if (total > bank.debitBalance) {
      report("Недостаточно средств на Debit: нужно " + formatPrice(total) + ", на счёте " +
        formatPrice(bank.debitBalance) + ". Заказ остаётся " + ORDER_STATUS + ".", true, false);
      return;
    }
    newBank = buildBank(bank.debitBalance - total, bank.creditDebt, "PAYMENT_DEBIT", total, 0, order.id);
  } else {
    const interest = calculateInterest(total);
    const growth = total + interest;
    const available = getAvailableCredit(bank);
    if (growth > available) {
      report("Недостаточно доступного кредита: нужно " + formatPrice(growth) + " (сумма " + formatPrice(total) +
        " + проценты " + formatPrice(interest) + "), доступно " + formatPrice(available) + ". Заказ остаётся " +
        ORDER_STATUS + ".", true, false);
      return;
    }
    newBank = buildBank(bank.debitBalance, bank.creditDebt + growth, "PAYMENT_CREDIT", total, interest, order.id);
  }

  finishBankOperation(report, newBank, "Учебная оплата выполнена: заказ №" + order.id + ".", null);
}

//Обработчики банка

navBank.addEventListener("click", function () {
  showSection("bank");
});

btnBankLogin.addEventListener("click", function () {
  showSection("account");
});

topupForm.addEventListener("submit", handleTopUp);
borrowForm.addEventListener("submit", handleBorrow);
repayForm.addEventListener("submit", handleRepay);

//v5.0: каталог в localStorage, панель администратора, стадии заказов, аналитика

const KEY_CATALOG = "os_catalog";
const KEY_ORDER_ADMIN = "os_order_admin";
const START_CATEGORIES = ["Электроника", "Одежда", "Дом"];
const START_NEXT_ID = 10;
const FULFILLMENT_STAGES = ["NEW", "PROCESSING", "SHIPPED", "COMPLETED"];
const STAGE_LABELS = { NEW: "новый", PROCESSING: "в обработке", SHIPPED: "отправлен", COMPLETED: "завершён" };
const TOP_LIMIT = 5;

let isAdmin = false; //временный флаг, в localStorage НЕ сохраняется
let orderAdmin = []; //записи { orderId, fulfillmentStatus }
let orderAdminBroken = false; //true - os_order_admin повреждён, стадии не перезаписываем
let editingCategory = null; //null - форма добавляет, иначе переименовывает эту категорию

//Элементы страницы
const btnAdminToggle = document.querySelector("#btn-admin-toggle");
const adminModeMessage = document.querySelector("#admin-mode-message");
const adminProductsCount = document.querySelector("#admin-products-count");
const adminProductsTable = document.querySelector("#admin-products-table");
const adminProductsMessage = document.querySelector("#admin-products-message");
const productForm = document.querySelector("#product-form");
const productIdInput = document.querySelector("#product-id");
const productNameInput = document.querySelector("#product-name");
const productCategorySelect = document.querySelector("#product-category");
const productPriceInput = document.querySelector("#product-price");
const btnProductReset = document.querySelector("#btn-product-reset");
const adminCategoriesList = document.querySelector("#admin-categories-list");
const adminCategoriesMessage = document.querySelector("#admin-categories-message");
const categoryForm = document.querySelector("#category-form");
const categoryFormTitle = document.querySelector("#category-form-title");
const categoryNameInput = document.querySelector("#category-name");
const btnCategorySave = document.querySelector("#btn-category-save");
const btnCategoryCancel = document.querySelector("#btn-category-cancel");
const orderPaidFilter = document.querySelector("#order-paid-filter");
const orderStageFilter = document.querySelector("#order-stage-filter");
const adminOrdersMessage = document.querySelector("#admin-orders-message");
const adminOrdersList = document.querySelector("#admin-orders-list");
const analyticsMessage = document.querySelector("#analytics-message");
const analyticsSummary = document.querySelector("#analytics-summary");
const analyticsTop = document.querySelector("#analytics-top");

//Админ-разделы подключаются к уже существующим объектам sections / navButtons
sections.adminProducts = document.querySelector("#section-admin-products");
sections.adminCategories = document.querySelector("#section-admin-categories");
sections.adminOrders = document.querySelector("#section-admin-orders");
sections.adminAnalytics = document.querySelector("#section-admin-analytics");
navButtons.adminProducts = document.querySelector("#nav-admin-products");
navButtons.adminCategories = document.querySelector("#nav-admin-categories");
navButtons.adminOrders = document.querySelector("#nav-admin-orders");
navButtons.adminAnalytics = document.querySelector("#nav-admin-analytics");
const adminKeys = ["adminProducts", "adminCategories", "adminOrders", "adminAnalytics"];

//Проверки данных

function normalizeName(text) {
  return text.trim().toLowerCase();
}

function isValidProduct(product) {
  return product !== null && typeof product === "object" &&
    Number.isSafeInteger(product.id) && product.id > 0 &&
    typeof product.name === "string" && product.name.trim().length >= 2 &&
    typeof product.category === "string" &&
    Number.isSafeInteger(product.price) && product.price > 0 &&
    typeof product.isArchived === "boolean";
}

//Целостность каталога: товары корректны, ID уникальны, категории без дублей, nextProductId больше всех ID
function isValidCatalog(value) {
  if (value === null || typeof value !== "object" || !Array.isArray(value.products) ||
    !Array.isArray(value.categories) || !Number.isSafeInteger(value.nextProductId)) {
    return false;
  }

  const seenNames = {};
  for (let i = 0; i < value.categories.length; i++) {
    const name = value.categories[i];
    if (typeof name !== "string" || name.trim().length < 2 || seenNames[normalizeName(name)] === true) {
      return false;
    }
    seenNames[normalizeName(name)] = true;
  }

  const seenIds = {};
  let maxId = 0;
  for (let i = 0; i < value.products.length; i++) {
    const product = value.products[i];
    if (!isValidProduct(product) || seenIds[product.id] === true || !value.categories.includes(product.category)) {
      return false;
    }
    seenIds[product.id] = true;
    if (product.id > maxId) {
      maxId = product.id;
    }
  }
  return value.nextProductId > maxId;
}

function isValidOrderAdmin(list) {
  if (!Array.isArray(list)) {
    return false;
  }
  const seen = {};
  for (let i = 0; i < list.length; i++) {
    const record = list[i];
    if (record === null || typeof record !== "object" || !Number.isInteger(record.orderId) ||
      !FULFILLMENT_STAGES.includes(record.fulfillmentStatus) || seen[record.orderId] === true) {
      return false;
    }
    seen[record.orderId] = true;
  }
  return true;
}

//Каталог: загрузка и сохранение

function applyCatalog(catalog) {
  goods = catalog.products;
  categories = catalog.categories;
  nextProductId = catalog.nextProductId;
}

//Первый запуск: товары из products.json. Дальше источник правды - os_catalog
async function loadCatalog() {
  const saved = readFromStorage(KEY_CATALOG);

  if (saved.status === "ok" && isValidCatalog(saved.value)) {
    applyCatalog(saved.value);
    return true;
  }

  if (saved.status !== "empty") {
    catalogBroken = true; //повреждённый каталог не перезаписываем начальным
    productList.textContent = "Сохранённый каталог повреждён. Каталог отключён, данные не изменены.";
    return false;
  }

  const initial = await loadProducts();
  if (initial === null) {
    return false;
  }

  const products = [];
  for (let i = 0; i < initial.length; i++) {
    products.push({ id: initial[i].id, name: initial[i].name, category: initial[i].category,
      price: initial[i].price, isArchived: false });
  }
  const startCatalog = { products: products, categories: START_CATEGORIES.slice(), nextProductId: START_NEXT_ID };

  if (!isValidCatalog(startCatalog)) {
    productList.textContent = "Начальный каталог из products.json некорректен.";
    return false;
  }
  if (!saveToStorage(KEY_CATALOG, startCatalog)) {
    setMessage(storageMessage, "Не удалось сохранить каталог в браузере. Изменения администратора не сохранятся.", true);
  }
  applyCatalog(startCatalog);
  return true;
}

//Проверка и запись нового каталога одной записью. Возвращает текст ошибки или ""
function commitCatalog(newCatalog) {
  if (!isValidCatalog(newCatalog)) {
    return "Изменение нарушает целостность каталога. Данные не изменены.";
  }
  if (!saveToStorage(KEY_CATALOG, newCatalog)) {
    return "Не удалось сохранить каталог. Данные не изменены.";
  }
  applyCatalog(newCatalog); //память обновляется только после успешной записи
  return "";
}

//Витрина покупателя: кнопки категорий строятся из categories

function renderCategoryButtons() {
  if (currentCategory !== "Все товары" && !categories.includes(currentCategory)) {
    currentCategory = "Все товары"; //выбранной категории больше нет
  }
  categoryButtons.textContent = "";
  const names = ["Все товары"].concat(categories);
  for (let i = 0; i < names.length; i++) {
    const name = names[i];
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = name;
    button.addEventListener("click", function () {
      setCategory(name);
    });
    categoryButtons.appendChild(button);
  }
  markActiveButtons();
}

function renderCategorySelect() {
  const previous = productCategorySelect.value;
  productCategorySelect.textContent = "";
  for (let i = 0; i < categories.length; i++) {
    const option = document.createElement("option");
    option.value = categories[i];
    option.textContent = categories[i];
    productCategorySelect.appendChild(option);
  }
  if (categories.includes(previous)) {
    productCategorySelect.value = previous;
  }
}

function refreshDetails() {
  if (selectedId === null) {
    return;
  }
  const good = findGood(selectedId);
  if (good === null || good.isArchived) {
    selectedId = null;
    detailsInfo.textContent = "Товар не выбран";
    return;
  }
  detailsInfo.textContent = "ID " + good.id + " | " + good.name + " | " + good.category + " | " + formatPrice(good.price);
}

//Обновляет магазин и админ-панель после любого изменения каталога
function refreshStoreViews() {
  renderCategoryButtons();
  renderCategorySelect();
  refreshCatalog();
  refreshDetails();
  refreshCart();
  renderAdmin();
}

//Названия архивных товаров, лежащих в корзине
function getArchivedCartNames() {
  const names = [];
  for (let i = 0; i < cart.length; i++) {
    const good = findGood(cart[i].productId);
    if (good !== null && good.isArchived) {
      names.push(good.name);
    }
  }
  return names;
}

//Режим администратора

function canAdmin(messageElement, needCatalog) {
  if (!isLoggedIn || profile === null) {
    setMessage(messageElement, "Для административных действий выполните учебный вход.", true);
    return false;
  }
  if (!isAdmin) {
    setMessage(messageElement, "Включите режим администратора.", true);
    return false;
  }
  if (needCatalog && (catalogBroken || !catalogLoaded)) {
    setMessage(messageElement, "Каталог недоступен или повреждён: изменения отключены, чтобы не потерять данные.", true);
    return false;
  }
  return true;
}

function toggleAdminMode() {
  if (!isLoggedIn || profile === null) {
    setMessage(adminModeMessage, "Для режима администратора выполните учебный вход.", true);
    return;
  }
  isAdmin = !isAdmin;
  setMessage(adminModeMessage, isAdmin ? "Режим администратора включён (учебная имитация, не защита)." : "", false);
  renderAdmin();
  showSection(isAdmin ? "adminProducts" : "account");
}

function renderAdmin() {
  btnAdminToggle.textContent = isAdmin ? "Выключить режим администратора" : "Режим администратора";
  for (let i = 0; i < adminKeys.length; i++) {
    navButtons[adminKeys[i]].hidden = !isAdmin;
  }
  if (!isAdmin) {
    return;
  }
  renderAdminProducts();
  renderAdminCategories();
  renderAdminOrders();
  renderAdminAnalytics();
}

function makeCell(text) {
  const cell = document.createElement("td");
  cell.textContent = text;
  return cell;
}

function makeButton(text, handler) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = text;
  button.addEventListener("click", handler);
  return button;
}

//Товары

//Количество активных и архивных товаров: общий расчёт для таблицы товаров и аналитики
function countGoodsByState() {
  let active = 0;
  let archived = 0;
  for (let i = 0; i < goods.length; i++) {
    if (goods[i].isArchived) {
      archived++;
    } else {
      active++;
    }
  }
  return { active: active, archived: archived };
}

//Новая копия товара с изменёнными полями (старый объект не меняется)
function copyProduct(good, changes) {
  return {
    id: good.id,
    name: changes.name !== undefined ? changes.name : good.name,
    category: changes.category !== undefined ? changes.category : good.category,
    price: changes.price !== undefined ? changes.price : good.price,
    isArchived: changes.isArchived !== undefined ? changes.isArchived : good.isArchived
  };
}

function renderAdminProducts() {
  const counts = countGoodsByState();
  adminProductsCount.textContent = "Активных: " + counts.active + " | Архивных: " + counts.archived;

  adminProductsTable.textContent = "";
  const table = document.createElement("table");
  const head = document.createElement("tr");
  const titles = ["ID", "Название", "Категория", "Цена", "Состояние", "Действия"];
  for (let i = 0; i < titles.length; i++) {
    const th = document.createElement("th");
    th.textContent = titles[i];
    head.appendChild(th);
  }
  table.appendChild(head);

  for (let i = 0; i < goods.length; i++) {
    const good = goods[i];
    const row = document.createElement("tr");
    row.className = good.isArchived ? "row-archived" : "";
    row.appendChild(makeCell(String(good.id)));
    row.appendChild(makeCell(good.name));
    row.appendChild(makeCell(good.category));
    row.appendChild(makeCell(formatPrice(good.price)));
    row.appendChild(makeCell(good.isArchived ? "архив" : "активен"));

    const actions = document.createElement("td");
    actions.appendChild(makeButton("Изменить", function () {
      fillProductForm(good.id);
    }));
    actions.appendChild(makeButton(good.isArchived ? "Восстановить" : "В архив", function () {
      setArchived(good.id, !good.isArchived);
    }));
    actions.appendChild(makeButton("Удалить", function () {
      deleteProduct(good.id);
    }));
    row.appendChild(actions);
    table.appendChild(row);
  }
  adminProductsTable.appendChild(table);
}

function fillProductForm(id) {
  const good = findGood(id);
  if (good === null) {
    return;
  }
  productIdInput.value = good.id;
  productNameInput.value = good.name;
  productCategorySelect.value = good.category;
  productPriceInput.value = good.price;
  setMessage(adminProductsMessage, "Товар ID " + good.id + " загружен в форму.", false);
}

function resetProductForm() {
  productIdInput.value = "";
  productNameInput.value = "";
  productPriceInput.value = "";
}

function handleProductSubmit(event) {
  event.preventDefault();
  if (!canAdmin(adminProductsMessage, true)) {
    return;
  }

  //Пустой ID - новый товар (ID выдаётся автоматически). Иначе товар должен существовать
  const idText = productIdInput.value.trim();
  let editing = null;
  if (idText !== "") {
    const id = readId(idText);
    editing = id === null ? null : findGood(id);
    if (editing === null) {
      setMessage(adminProductsMessage, "Товар с ID «" + idText + "» не найден. Данные не изменены.", true);
      return;
    }
  }

  const name = productNameInput.value.trim();
  const category = productCategorySelect.value;
  const price = readAmount(productPriceInput.value);

  if (name.length < 2) {
    setMessage(adminProductsMessage, "Название: не менее 2 символов.", true);
    return;
  }
  if (!categories.includes(category)) {
    setMessage(adminProductsMessage, "Выберите существующую категорию.", true);
    return;
  }
  if (price === null) {
    setMessage(adminProductsMessage, "Цена: целое положительное число рублей, например 1200.", true);
    return;
  }

  let products;
  let newNextId = nextProductId;
  let okText;
  let cartNotice = ""; //сообщение покупателю на странице корзины
  if (editing === null) {
    const newGood = { id: nextProductId, name: name, category: category, price: price, isArchived: false };
    products = goods.concat([newGood]);
    newNextId = nextProductId + 1;
    okText = "Товар «" + name + "» добавлен, ID " + newGood.id + ".";
  } else {
    products = goods.map(function (good) {
      if (good.id !== editing.id) {
        return good;
      }
      return copyProduct(good, { name: name, category: category, price: price });
    });
    okText = "Товар ID " + editing.id + " изменён.";
    if (editing.price !== price && findCartIndex(editing.id) !== -1) {
      okText += " Цена в корзине пересчитана по новому значению; созданные заказы не изменились.";
      cartNotice = "Цена товара «" + name + "» в корзине изменилась: была " + formatPrice(editing.price) + ", стала " + formatPrice(price) + ".";
    }
  }

  const error = commitCatalog({ products: products, categories: categories, nextProductId: newNextId });
  if (error !== "") {
    setMessage(adminProductsMessage, error, true);
    return;
  }
  resetProductForm();
  refreshStoreViews();
  if (cartNotice !== "") {
    setMessage(cartMessage, cartNotice, false);
  }
  setMessage(adminProductsMessage, okText, false);
}

function setArchived(id, archive) {
  if (!canAdmin(adminProductsMessage, true)) {
    return;
  }
  const target = findGood(id);
  if (target === null) {
    setMessage(adminProductsMessage, "Товар с ID " + id + " не найден. Данные не изменены.", true);
    return;
  }
  if (target.isArchived === archive) {
    setMessage(adminProductsMessage, archive ? "Товар уже в архиве." : "Товар уже активен.", true);
    return;
  }

  const products = goods.map(function (good) {
    if (good.id !== id) {
      return good;
    }
    return copyProduct(good, { isArchived: archive });
  });
  const error = commitCatalog({ products: products, categories: categories, nextProductId: nextProductId });
  if (error !== "") {
    setMessage(adminProductsMessage, error, true);
    return;
  }
  refreshStoreViews();
  let text = archive ? "Товар «" + target.name + "» перенесён в архив." : "Товар «" + target.name + "» восстановлен.";
  if (archive && findCartIndex(id) !== -1) {
    text += " Позиция в корзине помечена недоступной.";
  }
  setMessage(adminProductsMessage, text, false);
}

//Удаление окончательно: только если ID нет ни в корзине, ни в одном заказе
function deleteProduct(id) {
  if (!canAdmin(adminProductsMessage, true)) {
    return;
  }
  const target = findGood(id);
  if (target === null) {
    setMessage(adminProductsMessage, "Товар с ID " + id + " не найден. Данные не изменены.", true);
    return;
  }
  if (ordersBroken) {
    setMessage(adminProductsMessage, "История заказов повреждена: проверить использование товара нельзя. Удаление отклонено.", true);
    return;
  }

  let used = findCartIndex(id) !== -1;
  for (let i = 0; i < orders.length && !used; i++) {
    for (let j = 0; j < orders[i].items.length; j++) {
      if (orders[i].items[j].productId === id) {
        used = true;
      }
    }
  }
  if (used) {
    setMessage(adminProductsMessage, "Товар ID " + id + " есть в корзине или в заказах. Удаление отклонено: перенесите его в архив.", true);
    return;
  }

  if (!window.confirm("Удалить товар «" + target.name + "» окончательно?")) {
    setMessage(adminProductsMessage, "Удаление отменено.", false);
    return;
  }

  const products = goods.filter(function (good) {
    return good.id !== id;
  });
  //nextProductId не уменьшается: удалённый ID больше не используется
  const error = commitCatalog({ products: products, categories: categories, nextProductId: nextProductId });
  if (error !== "") {
    setMessage(adminProductsMessage, error, true);
    return;
  }
  refreshStoreViews();
  setMessage(adminProductsMessage, "Товар «" + target.name + "» удалён.", false);
}

//Категории

function countProductsInCategory(name) {
  let count = 0;
  for (let i = 0; i < goods.length; i++) {
    if (goods[i].category === name) {
      count++;
    }
  }
  return count;
}

function renderAdminCategories() {
  adminCategoriesList.textContent = "";
  for (let i = 0; i < categories.length; i++) {
    const name = categories[i];
    const row = document.createElement("div");
    row.className = "category-row";
    const label = document.createElement("span");
    label.textContent = name + " — товаров: " + countProductsInCategory(name);
    row.appendChild(label);
    row.appendChild(makeButton("Переименовать", function () {
      startCategoryEdit(name);
    }));
    row.appendChild(makeButton("Удалить", function () {
      deleteCategory(name);
    }));
    adminCategoriesList.appendChild(row);
  }
}

function startCategoryEdit(name) {
  editingCategory = name;
  categoryNameInput.value = name;
  categoryFormTitle.textContent = "Переименовать категорию «" + name + "»";
  btnCategorySave.textContent = "Переименовать";
  btnCategoryCancel.hidden = false;
}

function stopCategoryEdit() {
  editingCategory = null;
  categoryNameInput.value = "";
  categoryFormTitle.textContent = "Добавить категорию";
  btnCategorySave.textContent = "Добавить";
  btnCategoryCancel.hidden = true;
}

function handleCategorySubmit(event) {
  event.preventDefault();
  if (!canAdmin(adminCategoriesMessage, true)) {
    return;
  }

  const name = categoryNameInput.value.trim();
  if (name.length < 2) {
    setMessage(adminCategoriesMessage, "Название категории: не менее 2 символов.", true);
    return;
  }
  for (let i = 0; i < categories.length; i++) {
    if (normalizeName(categories[i]) === normalizeName(name) && categories[i] !== editingCategory) {
      setMessage(adminCategoriesMessage, "Такая категория уже есть (регистр и пробелы по краям не учитываются).", true);
      return;
    }
  }

  let newCategories;
  let products = goods;
  let okText;
  if (editingCategory === null) {
    newCategories = categories.concat([name]);
    okText = "Категория «" + name + "» добавлена.";
  } else {
    const oldName = editingCategory;
    newCategories = categories.map(function (item) {
      return item === oldName ? name : item;
    });
    //обновляем category у всех товаров, включая архивные; заказы не трогаем
    products = goods.map(function (good) {
      if (good.category !== oldName) {
        return good;
      }
      return copyProduct(good, { category: name });
    });
    okText = "Категория «" + oldName + "» переименована в «" + name + "».";
  }

  const error = commitCatalog({ products: products, categories: newCategories, nextProductId: nextProductId });
  if (error !== "") {
    setMessage(adminCategoriesMessage, error, true);
    return;
  }
  if (editingCategory !== null && currentCategory === editingCategory) {
    currentCategory = name; //выбранный фильтр следует за переименованием
  }
  stopCategoryEdit();
  refreshStoreViews();
  setMessage(adminCategoriesMessage, okText, false);
}

function deleteCategory(name) {
  if (!canAdmin(adminCategoriesMessage, true)) {
    return;
  }
  if (!categories.includes(name)) {
    setMessage(adminCategoriesMessage, "Категория не найдена. Данные не изменены.", true);
    return;
  }
  const count = countProductsInCategory(name);
  if (count > 0) {
    setMessage(adminCategoriesMessage, "Удаление отклонено: в категории «" + name + "» товаров: " + count + " (включая архивные).", true);
    return;
  }
  const newCategories = categories.filter(function (item) {
    return item !== name;
  });
  const error = commitCatalog({ products: goods, categories: newCategories, nextProductId: nextProductId });
  if (error !== "") {
    setMessage(adminCategoriesMessage, error, true);
    return;
  }
  if (editingCategory === name) {
    stopCategoryEdit();
  }
  refreshStoreViews(); //если фильтр был на этой категории, переключится на «Все товары»
  setMessage(adminCategoriesMessage, "Категория «" + name + "» удалена.", false);
}

//Заказы и стадии обработки

function getFulfillment(orderId) {
  for (let i = 0; i < orderAdmin.length; i++) {
    if (orderAdmin[i].orderId === orderId) {
      return orderAdmin[i].fulfillmentStatus;
    }
  }
  return "NEW"; //записи нет - стадия NEW
}

function formatOrderDate(order) {
  const date = new Date(order.createdAt);
  return Number.isNaN(date.getTime()) ? String(order.createdAt) : date.toLocaleString("ru-RU");
}

function renderAdminOrders() {
  adminOrdersList.textContent = "";
  if (ordersBroken || bankBroken || orderAdminBroken) {
    setMessage(adminOrdersMessage, "Данные заказов, банка или стадий повреждены: список отключён, ничего не изменено.", true);
    return;
  }

  const sorted = orders.slice().sort(function (a, b) {
    return a.id - b.id;
  });
  const paidMode = orderPaidFilter.value;
  const stageMode = orderStageFilter.value;
  let shown = 0;

  for (let i = 0; i < sorted.length; i++) {
    const order = sorted[i];
    const paid = isOrderPaid(order.id);
    const stage = getFulfillment(order.id);
    if ((paidMode === "paid" && !paid) || (paidMode === "unpaid" && paid)) {
      continue;
    }
    if (stageMode !== "all" && stage !== stageMode) {
      continue;
    }
    shown++;

    let text = "Заказ №" + order.id + "\nДата: " + formatOrderDate(order) + "\nПокупатель: " + order.userEmail + "\nТовары:\n";
    for (let j = 0; j < order.items.length; j++) {
      const item = order.items[j];
      text += "• " + item.name + " × " + item.quantity + " по " + formatPrice(item.price) + "\n";
    }
    text += "Итого: " + formatPrice(order.total) + "\nОплата: " + order.paymentMethod +
      "\nСтатус оплаты: " + (paid ? "DEMO_PAID" : ORDER_STATUS) +
      "\nСтадия: " + stage + " (" + STAGE_LABELS[stage] + ")";

    const block = document.createElement("div");
    block.className = "order";
    block.textContent = text;

    //Менять можно только стадию обработки; статус оплаты вручную не меняется
    const controls = document.createElement("div");
    controls.className = "stage-row";
    const select = document.createElement("select");
    for (let k = 0; k < FULFILLMENT_STAGES.length; k++) {
      const option = document.createElement("option");
      option.value = FULFILLMENT_STAGES[k];
      option.textContent = FULFILLMENT_STAGES[k];
      select.appendChild(option);
    }
    select.value = stage;
    controls.appendChild(select);
    controls.appendChild(makeButton("Сменить стадию", function () {
      changeStage(order.id, select.value);
    }));
    block.appendChild(controls);
    adminOrdersList.appendChild(block);
  }

  if (shown === 0) {
    adminOrdersList.textContent = "Заказов не найдено";
  }
}

//Отказ в смене стадии: список перерисовывается, чтобы select вернулся к реальной стадии
function rejectStage(text) {
  renderAdminOrders();
  setMessage(adminOrdersMessage, text, true);
}

function changeStage(orderId, target) {
  if (!canAdmin(adminOrdersMessage, false)) {
    return;
  }
  if (ordersBroken || bankBroken || orderAdminBroken) {
    rejectStage("Данные повреждены: смена стадии отключена.");
    return;
  }
  if (findOrderById(orderId) === null) {
    rejectStage("Заказ не найден. Данные не изменены.");
    return;
  }

  const currentIndex = FULFILLMENT_STAGES.indexOf(getFulfillment(orderId));
  const targetIndex = FULFILLMENT_STAGES.indexOf(target);
  if (targetIndex === -1) {
    rejectStage("Неизвестная стадия.");
    return;
  }
  if (targetIndex === currentIndex) {
    rejectStage("Заказ уже находится в этой стадии.");
    return;
  }
  if (targetIndex < currentIndex) {
    rejectStage("Обратные переходы запрещены.");
    return;
  }
  if (targetIndex > currentIndex + 1) {
    rejectStage("Стадии нельзя пропускать. Следующая: " + FULFILLMENT_STAGES[currentIndex + 1] + ".");
    return;
  }
  if (target === "PROCESSING" && !isOrderPaid(orderId)) {
    rejectStage("Заказ №" + orderId + " не оплачен: в обработку можно взять только оплаченный заказ.");
    return;
  }

  const newList = [];
  let replaced = false;
  for (let i = 0; i < orderAdmin.length; i++) {
    if (orderAdmin[i].orderId === orderId) {
      newList.push({ orderId: orderId, fulfillmentStatus: target });
      replaced = true;
    } else {
      newList.push(orderAdmin[i]);
    }
  }
  if (!replaced) {
    newList.push({ orderId: orderId, fulfillmentStatus: target });
  }

  if (!isValidOrderAdmin(newList) || !saveToStorage(KEY_ORDER_ADMIN, newList)) {
    rejectStage("Не удалось сохранить стадию. Данные не изменены.");
    return;
  }
  orderAdmin = newList;
  renderAdminOrders();
  setMessage(adminOrdersMessage, "Заказ №" + orderId + ": стадия " + target + ".", false);
}

//Аналитика: считается по заказам и банковской истории, фильтры списка заказов на неё не влияют

function calculateAnalytics() {
  const counts = countGoodsByState();

  const seen = {};
  const groups = {};
  let paidCount = 0;
  let sales = 0;
  let units = 0;

  for (let i = 0; i < orders.length; i++) {
    const order = orders[i];
    if (seen[order.id] === true) {
      continue; //один заказ учитывается один раз
    }
    seen[order.id] = true;
    if (!isOrderPaid(order.id)) {
      continue;
    }
    paidCount++;
    sales += order.total;
    for (let j = 0; j < order.items.length; j++) {
      const item = order.items[j];
      units += item.quantity;
      if (groups[item.productId] === undefined) {
        groups[item.productId] = { productId: item.productId, name: item.name, quantity: 0 };
      }
      groups[item.productId].quantity += item.quantity; //группируем по ID, а не по названию
    }
  }

  const top = [];
  for (const key in groups) {
    top.push(groups[key]);
  }
  top.sort(function (a, b) {
    if (b.quantity !== a.quantity) {
      return b.quantity - a.quantity;
    }
    return a.productId - b.productId;
  });

  return {
    active: counts.active, archived: counts.archived, total: orders.length, paid: paidCount,
    unpaid: orders.length - paidCount, sales: sales,
    average: paidCount === 0 ? 0 : sales / paidCount, units: units, top: top.slice(0, TOP_LIMIT)
  };
}

function formatMoney(value) {
  return Number(value.toFixed(2)).toLocaleString("ru-RU", { maximumFractionDigits: 2 }) + " ₽";
}

function renderAdminAnalytics() {
  analyticsSummary.textContent = "";
  analyticsTop.textContent = "";
  if (ordersBroken || bankBroken || bank === null || catalogBroken || !catalogLoaded) {
    setMessage(analyticsMessage, "Данные заказов, банка или каталога недоступны или повреждены: расчёт не выполнен (нули не показываются).", true);
    return;
  }
  setMessage(analyticsMessage, "", false);

  const stats = calculateAnalytics();
  analyticsSummary.textContent =
    "Товаров: активных " + stats.active + ", архивных " + stats.archived +
    "\nВсего заказов: " + stats.total +
    "\nОплаченных: " + stats.paid + " | Неоплаченных: " + stats.unpaid +
    "\nСумма продаж: " + formatMoney(stats.sales) +
    "\nСредний чек: " + formatMoney(stats.average) +
    "\nПродано единиц: " + stats.units;

  if (stats.paid === 0) {
    analyticsTop.textContent = "Продаж пока нет";
    return;
  }
  let text = "";
  for (let i = 0; i < stats.top.length; i++) {
    const row = stats.top[i];
    text += (i + 1) + ". ID " + row.productId + " | " + row.name + " | " + row.quantity + " шт.\n";
  }
  analyticsTop.textContent = text;
}

//Обработчики v5.0

btnAdminToggle.addEventListener("click", toggleAdminMode);
productForm.addEventListener("submit", handleProductSubmit);
btnProductReset.addEventListener("click", function () {
  resetProductForm();
  setMessage(adminProductsMessage, "", false);
});
categoryForm.addEventListener("submit", handleCategorySubmit);
btnCategoryCancel.addEventListener("click", function () {
  stopCategoryEdit();
  setMessage(adminCategoriesMessage, "", false);
});
orderPaidFilter.addEventListener("change", renderAdminOrders);
orderStageFilter.addEventListener("change", renderAdminOrders);
navButtons.adminProducts.addEventListener("click", function () {
  showSection("adminProducts");
});
navButtons.adminCategories.addEventListener("click", function () {
  showSection("adminCategories");
});
navButtons.adminOrders.addEventListener("click", function () {
  showSection("adminOrders");
});
navButtons.adminAnalytics.addEventListener("click", function () {
  showSection("adminAnalytics");
});

//Первый вывод при открытии страницы сначала грузим каталог, потом восстанавливаем данные
async function startApp() {
  catalogLoaded = await loadCatalog();
  loadSavedData();
  renderCategoryButtons();
  renderCategorySelect();
  if (catalogLoaded) {
    refreshCatalog();
  }
  refreshCart();
  refreshAccount();
  initGoogleAuth();
  showSection("catalog");
}

startApp();