// NIEVE
const snowCanvas = document.getElementById('snow');
const snowContext = snowCanvas.getContext('2d');
const snowflakes = [];
const snowCover = [];
const snowSegmentWidth = 6;
const snowGrowth = 2.5; // cuánto sube el montón por copo (súbelo para que llene más rápido)
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const tabla = document.querySelector('table');
const contadorWrap = document.getElementById('contadorWrap');
const contadorNegro = document.getElementById('contadorNegro');
let lastSnowFrame = 0;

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
    snowCover.length = Math.ceil(window.innerWidth / snowSegmentWidth);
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

// Altura máxima de la nieve = distancia desde el suelo hasta el borde inferior de la tabla
function getMaxSnowCover() {
    const tablaBottom = tabla.getBoundingClientRect().bottom;
    return Math.max(0, window.innerHeight - tablaBottom);
}

// Pone en negro solo la parte del contador que queda tapada por la nieve
function updateBlackCountdown(floor) {
    const r = contadorWrap.getBoundingClientRect();
    const highest = Math.max(0, ...snowCover);
    if (r.width === 0 || r.top > floor || r.bottom < floor - highest) {
        contadorNegro.style.clipPath = 'inset(100%)';
        return;
    }
    const toPoint = (x, y) =>
        `${((x - r.left) / r.width * 100).toFixed(2)}% ${((y - r.top) / r.height * 100).toFixed(2)}%`;

    const points = [toPoint(0, floor - (snowCover[0] || 0))];
    snowCover.forEach((height, index) => {
        const x = Math.min(window.innerWidth, (index + 0.5) * snowSegmentWidth);
        points.push(toPoint(x, floor - height));
    });
    points.push(toPoint(window.innerWidth, floor), toPoint(0, floor));
    contadorNegro.style.clipPath = `polygon(${points.join(',')})`;
}

function drawSnow(timestamp) {
    snowContext.clearRect(0, 0, window.innerWidth, window.innerHeight);
    lastSnowFrame = timestamp;

    const floor = getSnowFloor();
    const maxCover = getMaxSnowCover();

    // Si se redimensiona la ventana, nunca pasar del límite
    for (let i = 0; i < snowCover.length; i++) {
        if (snowCover[i] > maxCover) snowCover[i] = maxCover;
    }

    snowflakes.forEach(flake => {
        flake.y += flake.speed;
        flake.x += flake.drift;
        const groundIndex = Math.max(0, Math.min(
            snowCover.length - 1,
            Math.floor(flake.x / snowSegmentWidth)
        ));
        if (flake.y + flake.radius >= floor - snowCover[groundIndex]) {
            [groundIndex - 1, groundIndex, groundIndex + 1].forEach((index, offset) => {
                if (index >= 0 && index < snowCover.length) {
                    snowCover[index] = Math.min(
                        maxCover,
                        snowCover[index] + (offset === 1 ? snowGrowth : snowGrowth / 2)
                    );
                }
            });
            Object.assign(flake, createSnowflake());
        }
        if (flake.x < -flake.radius) flake.x = window.innerWidth + flake.radius;
        if (flake.x > window.innerWidth + flake.radius) flake.x = -flake.radius;

        snowContext.beginPath();
        snowContext.arc(flake.x, flake.y, flake.radius, 0, Math.PI * 2);
        snowContext.fillStyle = `rgba(255, 255, 255, ${flake.opacity})`;
        snowContext.fill();
    });

    // Montón de nieve desde el fondo de la ventana hacia arriba
    snowContext.beginPath();
    snowContext.moveTo(0, floor - (snowCover[0] || 0));
    snowCover.forEach((height, index) => {
        snowContext.lineTo(
            Math.min(window.innerWidth, (index + 0.5) * snowSegmentWidth),
            floor - height
        );
    });
    snowContext.lineTo(window.innerWidth, floor);
    snowContext.lineTo(0, floor);
    snowContext.closePath();
    snowContext.fillStyle = 'rgba(255, 255, 255, 0.9)';
    snowContext.fill();

    updateBlackCountdown(floor);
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