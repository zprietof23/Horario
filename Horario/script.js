// NIEVE
const snowCanvas = document.getElementById('snow');
const snowContext = snowCanvas.getContext('2d');
const snowflakes = [];
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const tabla = document.querySelector('table');
const contadorWrap = document.getElementById('contadorWrap');
const contadorNegro = document.getElementById('contadorNegro');

// Ajustes de la nieve acumulada
const snowSegmentWidth = 4;  // ancho (px) de cada columna del montón
const snowVolume = 7.5;      // nieve que aporta cada copo (súbelo para que llene más rápido)
const snowSlope = 0.45;      // pendiente máxima estable (ángulo de reposo): menos = montones más suaves
const snowSmooth = 0.08;     // cuánto se alisa la superficie en cada pasada (más = más plana)
const snowAvalanche = 0.3;   // rapidez con la que resbala la nieve que supera la pendiente máxima
const snowPasses = 4;        // pasadas de asentamiento por frame
const snowSideClimb = 1;     // subida por los lados de la tabla: 0 = no sube, 1 = hasta su borde superior
const snowKernel = [0.05, 0.1, 0.2, 0.3, 0.2, 0.1, 0.05]; // cómo se reparte cada copo entre columnas vecinas (suma 1)

const snowCover = [];   // altura de nieve de cada columna
const snowCap = [];     // altura máxima permitida en cada columna
const snowIsTable = []; // true si la columna está a la altura de la tabla (horizontalmente)

function resizeSnow() {
    const previousSnowCover = snowCover.slice();
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    snowCanvas.width = window.innerWidth * pixelRatio;
    snowCanvas.height = window.innerHeight * pixelRatio;
    snowContext.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

    const count = Math.min(120, Math.max(30, Math.floor(
        window.innerWidth * window.innerHeight / 9000
    )));
    snowflakes.length = 0;
    for (let i = 0; i < count; i++) {
        snowflakes.push(createSnowflake(true));
    }
    snowCover.length = snowCap.length = snowIsTable.length =
        Math.ceil(window.innerWidth / snowSegmentWidth);
    for (let index = 0; index < snowCover.length; index++) {
        const previousIndex = Math.floor(
            (index + 0.5) * previousSnowCover.length / snowCover.length
        );
        snowCover[index] = previousSnowCover[previousIndex] || 0;
    }
}

function createSnowflake(randomHeight = false) {
    return {
        x: Math.random() * window.innerWidth,
        y: randomHeight ? Math.random() * window.innerHeight : -5,
        radius: Math.random() * 2 + 1,
        speed: Math.random() * 1.2 + 0.5,
        drift: Math.random() * 0.8 - 0.4,
        opacity: Math.random() * 0.6 + 0.3
    };
}

// Suelo = parte de abajo de la ventana
function getSnowFloor() {
    return window.innerHeight;
}

// Altura máxima de cada columna: delante de la tabla llega hasta su borde inferior;
// a los lados puede seguir subiendo pegada a los bordes de la tabla y baja en rampa hacia fuera
function updateSnowCaps() {
    const rect = tabla.getBoundingClientRect();
    const capTable = Math.max(0, window.innerHeight - rect.bottom);
    const capEdge = Math.min(window.innerHeight, Math.max(
        capTable,
        window.innerHeight - rect.bottom + snowSideClimb * rect.height
    ));
    for (let i = 0; i < snowCap.length; i++) {
        const left = i * snowSegmentWidth;
        const right = left + snowSegmentWidth;
        snowIsTable[i] = right > rect.left && left < rect.right;
        const distance = snowIsTable[i] ? 0 : Math.max(rect.left - right, left - rect.right);
        snowCap[i] = snowIsTable[i]
            ? capTable
            : Math.max(capTable, capEdge - distance * snowSlope);
    }
}

// Mete nieve en una columna; si está llena, la que sobra resbala hasta la columna más cercana con hueco
function addSnowAt(index, amount) {
    const fill = (i) => {
        const put = Math.max(0, Math.min(amount, snowCap[i] - snowCover[i]));
        snowCover[i] += put;
        amount -= put;
    };
    for (let d = 0; amount > 0.0001 && d < snowCover.length; d++) {
        if (index - d >= 0) fill(index - d);
        if (d > 0 && index + d < snowCover.length) fill(index + d);
    }
}

// Un copo se reparte en una "colina" suave de columnas, no en un pico
function depositSnow(center) {
    const half = (snowKernel.length - 1) / 2;
    snowKernel.forEach((weight, k) => {
        const index = Math.max(0, Math.min(snowCover.length - 1, center + k - half));
        addSnowAt(index, snowVolume * weight);
    });
}

// Asentamiento: la nieve se alisa y lo que supera el ángulo de reposo resbala hacia el lado más bajo
function settleSnow() {
    const last = snowCover.length - 1;
    const maxDiff = snowSegmentWidth * snowSlope;
    for (let pass = 0; pass < snowPasses; pass++) {
        for (let n = 0; n < last; n++) {
            const i = pass % 2 === 0 ? n : last - 1 - n; // se alterna la dirección para no sesgar
            const diff = snowCover[i] - snowCover[i + 1];
            const excess = Math.abs(diff) - maxDiff;
            let flow = diff * snowSmooth + (excess > 0 ? Math.sign(diff) * excess * snowAvalanche : 0);
            if (flow > 0) {
                flow = Math.max(0, Math.min(flow, snowCover[i], snowCap[i + 1] - snowCover[i + 1]));
            } else {
                flow = -Math.max(0, Math.min(-flow, snowCover[i + 1], snowCap[i] - snowCover[i]));
            }
            snowCover[i] -= flow;
            snowCover[i + 1] += flow;
        }
    }
}

// Contorno de la nieve como lista de puntos [x, y]; junto a la tabla hay un escalón vertical
function getSnowProfile(floor) {
    const last = snowCover.length - 1;
    const points = [[0, floor - snowCover[0]]];
    for (let i = 0; i <= last; i++) {
        const x = Math.min(window.innerWidth, (i + 0.5) * snowSegmentWidth);
        points.push([x, floor - snowCover[i]]);
        if (i < last && snowIsTable[i] !== snowIsTable[i + 1]) {
            const edge = (i + 1) * snowSegmentWidth;
            points.push([edge, floor - snowCover[i]], [edge, floor - snowCover[i + 1]]);
        }
    }
    points.push([window.innerWidth, floor - snowCover[last]]);
    return points;
}

// Pone en negro solo la parte del contador que queda tapada por la nieve
function updateBlackCountdown(floor, profile) {
    const r = contadorWrap.getBoundingClientRect();
    const margin = snowSegmentWidth * 2;
    const points = profile.filter(([x]) => x >= r.left - margin && x <= r.right + margin);
    if (r.width === 0 || points.length === 0 || r.top > floor ||
        r.bottom < Math.min(...points.map(([, y]) => y))) {
        contadorNegro.style.clipPath = 'inset(100%)';
        return;
    }
    const toPoint = (x, y) =>
        `${((x - r.left) / r.width * 100).toFixed(2)}% ${((y - r.top) / r.height * 100).toFixed(2)}%`;

    const polygon = points.map(([x, y]) => toPoint(x, y));
    polygon.push(toPoint(points[points.length - 1][0], floor), toPoint(points[0][0], floor));
    contadorNegro.style.clipPath = `polygon(${polygon.join(',')})`;
}

function drawSnow() {
    snowContext.clearRect(0, 0, window.innerWidth, window.innerHeight);

    const floor = getSnowFloor();
    updateSnowCaps();

    // Si se redimensiona la ventana o se mueve la tabla, nunca pasar del límite
    for (let i = 0; i < snowCover.length; i++) {
        if (snowCover[i] > snowCap[i]) snowCover[i] = snowCap[i];
    }

    snowflakes.forEach(flake => {
        flake.y += flake.speed;
        flake.x += flake.drift;
        const groundIndex = Math.max(0, Math.min(
            snowCover.length - 1,
            Math.floor(flake.x / snowSegmentWidth)
        ));
        if (flake.y + flake.radius >= floor - snowCover[groundIndex]) {
            depositSnow(groundIndex);
            Object.assign(flake, createSnowflake());
        }
        if (flake.x < -flake.radius) flake.x = window.innerWidth + flake.radius;
        if (flake.x > window.innerWidth + flake.radius) flake.x = -flake.radius;

        snowContext.beginPath();
        snowContext.arc(flake.x, flake.y, flake.radius, 0, Math.PI * 2);
        snowContext.fillStyle = `rgba(255, 255, 255, ${flake.opacity})`;
        snowContext.fill();
    });

    settleSnow();

    // Montón de nieve desde el fondo de la ventana hacia arriba
    const profile = getSnowProfile(floor);
    snowContext.beginPath();
    snowContext.moveTo(profile[0][0], profile[0][1]);
    for (let k = 1; k < profile.length; k++) {
        snowContext.lineTo(profile[k][0], profile[k][1]);
    }
    snowContext.lineTo(window.innerWidth, floor);
    snowContext.lineTo(0, floor);
    snowContext.closePath();
    snowContext.fillStyle = 'rgba(255, 255, 255, 0.9)';
    snowContext.fill();

    updateBlackCountdown(floor, profile);
    requestAnimationFrame(drawSnow);
}

if (!reduceMotion.matches) {
    resizeSnow();
    window.addEventListener('resize', resizeSnow);
    requestAnimationFrame(drawSnow);
}

// RELOJ
function updateClock() {
    const now = new Date();
    const hours = now.getHours().toString().padStart(2, '0');
    const minutes = now.getMinutes().toString().padStart(2, '0');
    const seconds = now.getSeconds().toString().padStart(2, '0');
    document.getElementById('clock').textContent = `${hours}:${minutes}:${seconds}`;
    if (document.hidden) {
        document.title = `${hours}:${minutes}:${seconds} - 3WAG1 ordutegia`;
    } else {
        document.title = "3WAG1 - Klaseko ordutegia";
    }
}
setInterval(updateClock, 1000);
updateClock();

// FUNCION BOTON CONVALIDADOS
function toggleConvalidados() {
    const btn = document.getElementById('btnConvalidados');
    btn.classList.toggle('active');
    const cells = document.querySelectorAll('.convalidado');
    cells.forEach(cell => {
        cell.classList.toggle('convalidado-blank');
    });
}

// Función auxiliar que mapea la tabla teniendo en cuenta rowspan y colspan
function getCellByColumn(rowIndex, colIndex) {
    const grid = [];
    const trs = document.querySelectorAll('tbody tr');

    trs.forEach((tr, rIdx) => {
        grid[rIdx] = grid[rIdx] || [];
        let cIdx = 0;

        Array.from(tr.children).forEach(cell => {
            while (grid[rIdx][cIdx]) cIdx++;

            const rowspan = parseInt(cell.getAttribute('rowspan') || 1);
            const colspan = parseInt(cell.getAttribute('colspan') || 1);

            for (let r = 0; r < rowspan; r++) {
                for (let c = 0; c < colspan; c++) {
                    grid[rIdx + r] = grid[rIdx + r] || [];
                    grid[rIdx + r][cIdx + c] = cell;
                }
            }
            cIdx += colspan;
        });
    });

    return grid[rowIndex] ? grid[rowIndex][colIndex] : null;
}

// --- FUNCION PRINCIPAL DE RESALTADO ---
function highlightSchedule() {
    const now = new Date();
    const day = now.getDay(); // 0 = Domingo, 1 = Lunes, ... 5 = Viernes
    const hour = now.getHours();
    const minute = now.getMinutes();
    const nowMin = hour * 60 + minute;
    const rows = document.querySelectorAll('tbody tr');

    // 1. Limpiar resaltados anteriores
    document.querySelectorAll('td, th').forEach(el => {
        el.classList.remove('highlight', 'highlight-top', 'highlight-bottom', 'highlight-right');
    });

    // 2. Resaltar cabecera del día
    const daysMap = {1:'mon', 2:'tue', 3:'wed', 4:'thu', 5:'fri'};
    if (daysMap[day]) {
        document.getElementById(daysMap[day]).classList.add('highlight');
    }

    const timeSlots = [
        // [startH, startM, endH, endM, rowIndex, isBreak]
        [8, 0, 9, 0, 0, false],
        [9, 0, 10, 0, 1, false],
        [10, 0, 11, 0, 2, false],
        [11, 0, 11, 30, 3, true], // Atsedenaldia
        [11, 30, 12, 30, 4, false],
        [12, 30, 13, 30, 5, false],
        [13, 30, 14, 30, 6, false]
    ];

    if (day >= 1 && day <= 5) {
        timeSlots.forEach(([startH, startM, endH, endM, rowIndex, isBreak]) => {
            const startMin = startH * 60 + startM;
            const endMin = endH * 60 + endM;

            if (nowMin >= startMin && nowMin < endMin) {
                const row = rows[rowIndex];
                if (row) {
                    const timeCell = row.children[0];
                    timeCell.classList.add('highlight');
                    timeCell.classList.add('highlight-right');

                    let classCell = null;
                    if (isBreak) {
                        classCell = row.children[1];
                    } else {
                        classCell = getCellByColumn(rowIndex, day);
                    }

                    if (classCell) {
                        classCell.classList.add('highlight');
                    }

                    const prevRowIndex = rowIndex - 1;

                    if (rowIndex === 0 || rowIndex === 4) {
                        timeCell.classList.add('highlight-top');
                        if (classCell) classCell.classList.add('highlight-top');
                    } else if (prevRowIndex >= 0 && !isBreak && !timeSlots[prevRowIndex][5]) {
                        const prevClassCell = getCellByColumn(prevRowIndex, day);
                        if (classCell && prevClassCell && classCell.textContent !== prevClassCell.textContent) {
                            timeCell.classList.add('highlight-top');
                            classCell.classList.add('highlight-top');
                        }
                    }

                    const nextRowIndex = rowIndex + 1;

                    if (rowIndex === 6 || rowIndex === 2) {
                        timeCell.classList.add('highlight-bottom');
                        if (classCell) classCell.classList.add('highlight-bottom');
                    } else if (nextRowIndex < rows.length && !isBreak && !timeSlots[nextRowIndex][5]) {
                        const nextClassCell = getCellByColumn(nextRowIndex, day);
                        if (classCell && nextClassCell && classCell.textContent !== nextClassCell.textContent) {
                            timeCell.classList.add('highlight-bottom');
                            classCell.classList.add('highlight-bottom');
                        }
                    }

                    if (isBreak) {
                        timeCell.classList.add('highlight-top', 'highlight-bottom');
                        if (classCell) classCell.classList.add('highlight-top', 'highlight-bottom', 'highlight-right');
                    }
                }
            }
        });
    }
}

setInterval(highlightSchedule, 1000);
highlightSchedule();

// CONTADOR CUENTA ATRÁS HASTA EL 23 DE DICIEMBRE
(function () {
    const contador = document.getElementById('contador');
    if (!contador) return;

    const dosDigitos = (num) => num.toString().padStart(2, '0');

    // Escribe el texto en el contador y en su copia negra
    const escribir = (texto) => {
        contador.textContent = texto;
        contadorNegro.textContent = texto;
    };

    function actualizarContador() {
        const ahora = new Date();
        const anio = ahora.getFullYear();
        const inicio = new Date(anio, 11, 23, 0, 0, 0);
        const fin = new Date(anio, 11, 23, 23, 59, 59);

        if (ahora >= inicio && ahora <= fin) {
            escribir('🎄 Gabonak!');
            return;
        }

        const objetivo = ahora < inicio
            ? inicio
            : new Date(anio + 1, 11, 23, 0, 0, 0);

        const faltan = Math.max(0, objetivo.getTime() - ahora.getTime());
        const totalSegundos = Math.floor(faltan / 1000);
        const dias = Math.floor(totalSegundos / 86400);
        const horas = Math.floor((totalSegundos % 86400) / 3600);
        const minutos = Math.floor((totalSegundos % 3600) / 60);
        const segundos = totalSegundos % 60;

        escribir('Faltan ' + dias + ' egun · '
            + dosDigitos(horas) + ':' + dosDigitos(minutos) + ':' + dosDigitos(segundos));
    }

    actualizarContador();
    setInterval(actualizarContador, 1000);
})();