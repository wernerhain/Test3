"use strict";

const MAX_ZIFFERN = 15;
const ZEICHEN = { "+": "+", "-": "−", "*": "×", "/": "÷" };

function neuerZustand() {
  return {
    teile: [], // abgeschlossene Eingaben, abwechselnd Zahl und Operator
    eingabe: "0", // aktuelle Zahl als Text mit Punkt; "" direkt nach einem Operator
    fertig: false, // true, solange ein Ergebnis angezeigt wird
    fehler: false,
    rechnung: "", // zuletzt ausgewertete Rechnung
  };
}

// Entfernt Rundungsfehler wie 0.1 + 0.2 = 0.30000000000000004
function runden(zahl) {
  return Number(zahl.toPrecision(14));
}

// Rechnet [Zahl, Operator, Zahl, ...] mit Punkt vor Strich aus.
// Liefert null bei Division durch 0 oder Überlauf.
function berechne(teile) {
  const summanden = [teile[0]];
  for (let i = 1; i < teile.length; i += 2) {
    const zahl = teile[i + 1];
    const letzter = summanden.length - 1;
    switch (teile[i]) {
      case "+": summanden.push(zahl); break;
      case "-": summanden.push(-zahl); break;
      case "*": summanden[letzter] *= zahl; break;
      case "/": summanden[letzter] /= zahl; break;
    }
  }
  const summe = summanden.reduce((a, b) => a + b, 0);
  return Number.isFinite(summe) ? runden(summe) : null;
}

function alsText(wert) {
  return String(wert).replace(".", ",").replace("-", "−");
}

function rechnungAlsText(teile) {
  return teile.map((teil) => ZEICHEN[teil] ?? alsText(teil)).join(" ");
}

// Verarbeitet eine Taste und liefert den neuen Zustand.
function druecke(alt, taste) {
  if (taste === "C") return neuerZustand();

  // Nach einem Fehler beginnt jede Taste eine neue Rechnung
  const z = alt.fehler ? neuerZustand() : { ...alt, teile: [...alt.teile] };

  if (/^[0-9,]$/.test(taste)) {
    if (z.fertig) {
      z.eingabe = "0";
      z.fertig = false;
      z.rechnung = "";
    }
    if (taste === ",") {
      if (!z.eingabe.includes(".")) z.eingabe = (z.eingabe || "0") + ".";
    } else if (z.eingabe === "0") {
      z.eingabe = taste;
    } else if (z.eingabe.replace(".", "").length < MAX_ZIFFERN) {
      z.eingabe += taste;
    }
  } else if (taste in ZEICHEN) {
    if (z.eingabe === "") {
      z.teile[z.teile.length - 1] = taste; // Operator austauschen
    } else {
      z.teile.push(Number(z.eingabe), taste);
      z.eingabe = "";
    }
    z.fertig = false;
    z.rechnung = "";
  } else if (taste === "DEL") {
    if (z.fertig) return neuerZustand();
    if (z.eingabe === "") {
      z.teile.pop();
      z.eingabe = String(z.teile.pop());
    } else {
      z.eingabe = z.eingabe.slice(0, -1);
      // Reste wie "", "-" oder "1e+" sind keine gültige Zahl
      if (z.eingabe === "" || Number.isNaN(Number(z.eingabe))) z.eingabe = "0";
    }
  } else if (taste === "=") {
    if (z.teile.length === 0) return z;
    if (z.eingabe === "") z.teile.pop(); // offenen Operator ignorieren
    else z.teile.push(Number(z.eingabe));
    const ergebnis = berechne(z.teile);
    z.rechnung = rechnungAlsText(z.teile) + " =";
    z.teile = [];
    z.fertig = true;
    z.fehler = ergebnis === null;
    z.eingabe = z.fehler ? "0" : String(ergebnis);
  }
  return z;
}

function anzeige(z) {
  return {
    rechnung: z.rechnung || rechnungAlsText(z.teile),
    ergebnis: z.fehler ? "Fehler" : alsText(z.eingabe || z.teile[z.teile.length - 2]),
  };
}

if (typeof document !== "undefined") {
  const rechnungFeld = document.getElementById("rechnung");
  const ergebnisFeld = document.getElementById("ergebnis");
  const TASTATUR = { Enter: "=", Escape: "C", Backspace: "DEL", ".": "," };
  let zustand = neuerZustand();

  const verarbeite = (taste) => {
    zustand = druecke(zustand, taste);
    const text = anzeige(zustand);
    rechnungFeld.textContent = text.rechnung;
    ergebnisFeld.textContent = text.ergebnis;
  };

  document.querySelector(".tasten").addEventListener("click", (e) => {
    const knopf = e.target.closest("button");
    if (knopf) verarbeite(knopf.dataset.taste);
  });

  document.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const taste = TASTATUR[e.key] ?? e.key;
    if (/^([0-9,+\-*\/=C]|DEL)$/.test(taste)) {
      e.preventDefault(); // sonst löst Enter zusätzlich den fokussierten Knopf aus
      verarbeite(taste);
    }
  });
}

// Export nur für Tests unter Node.js
if (typeof module !== "undefined") {
  module.exports = { neuerZustand, druecke, anzeige };
}
