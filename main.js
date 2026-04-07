// Funcion para convertir una direccion IP en formato string a un numero entero de 32 bits
function ipToInt(ip) {
    // Divide la IP en octetos
    const parts = ip.split('.');
    // Verifica que tenga exactamente 4 octetos
    if (parts.length !== 4) return null;
        let result = 0;
            for (let i = 0; i < 4; i++) {
                const octet = parseInt(parts[i], 10);
                // Verifica que cada octeto sea un numero entre 0 y 255
                if (isNaN(octet) || octet < 0 || octet > 255) return null;
                // Desplaza cada octeto a su posicion correspondiente y lo suma al resultado
                result = (result << 8) | octet;
            }
            return result >>> 0; // Asegura que sea un numero sin signo de 32 bits
        }

// Funcion para convertir un numero entero de 32 bits a una direccion IP en formato string
function intToIp(num) {
    // Extrae cada octeto desplazando y aplicando mascara, luego los une con puntos
    return [(num >>> 24) & 0xFF, (num >>> 16) & 0xFF, (num >>> 8) & 0xFF, num & 0xFF].join('.');
}

// Funcion para convertir un prefijo CIDR (ej: /24) a una mascara de subred
function prefixToMask(prefix) {
    // Si el prefijo es 0, la mascara es 0
    // Para otros valores, desplaza 1's a la izquierda segun el prefijo
    return prefix === 0 ? 0 : ((0xFFFFFFFF << (32 - prefix)) >>> 0);
}

// Funcion para convertir una mascara de subred a prefijo CIDR
function maskToPrefix(mask) {
    let count = 0;
    // Cuenta los bits consecutivos 1 desde la izquierda
    for (let i = 31; i >= 0; i--) {
        if (mask & (1 << i)) count++;
        else break; // Se detiene al encontrar el primer 0
    }
    return count;
}

// Funciones para determinar la clase de una direccion IP segun su primer octeto
function isClassA(firstOctet) { 
    return firstOctet >= 1 && firstOctet <= 126; 
}
function isClassB(firstOctet) { 
    return firstOctet >= 128 && firstOctet <= 191; 
}
function isClassC(firstOctet) { 
    return firstOctet >= 192 && firstOctet <= 223; 
}

// Funcion principal que realiza todos los calculos
function calc() {
    // Obtiene los valores de los campos de entrada
    const ipStr = document.getElementById('ip').value;
    const nSubs = parseInt(document.getElementById('subnets').value, 10);
    const mode = document.getElementById('maxGen').value;
    const out = document.getElementById('result'); 
    out.innerHTML = ''; // Limpia resultados anteriores

// Convierte la IP a entero y valida el formato
const ipInt = ipToInt(ipStr);
    if (ipInt === null) { 
        out.innerHTML = '<div class="error">IP inválida. Usa formato x.x.x.x (0-255).</div>'; 
        return; 
    }

// Determina la clase de la IP segun el primer octeto
const first = (ipStr.trim().split('.')[0] | 0);
    let cls = '?'; 
    let defaultPrefix = 0;

    if (isClassA(first)) { 
        cls = 'A'; 
        defaultPrefix = 8; // Mascara por defecto para clase A: 255.0.0.0
    } else if (isClassB(first)) { 
        cls = 'B'; 
        defaultPrefix = 16; // Mascara por defecto para clase B: 255.255.0.0
    } else if (isClassC(first)) { 
        cls = 'C'; 
        defaultPrefix = 24; // Mascara por defecto para clase C: 255.255.255.0
    } else { 
        out.innerHTML = '<div class="error">IP fuera de clases A/B/C válidas (ej. no 127.*, 0.* ni multicast/experimentales).</div>'; 
        return; 
    }

// Valida el numero de subredes
    if (!(Number.isInteger(nSubs) && nSubs > 0)) { 
        out.innerHTML = '<div class="error">Cantidad de subredes inválida (debe ser entero > 0).</div>'; 
        return; 
    }

// Calcula cuantos bits se necesitan para el numero de subredes solicitado
    const hostBits = 32 - defaultPrefix; // Bits disponibles para hosts/subredes
    const neededBits = Math.ceil(Math.log2(nSubs)); // Bits necesarios para las subredes

    if (!isFinite(neededBits)) { 
        out.innerHTML = '<div class="error">Número de subredes demasiado grande.</div>'; 
        return; 
    }

// Verifica si es posible crear las subredes solicitadas
    if (neededBits > hostBits) { 
        out.innerHTML = '<div class="error">No se pueden obtener ' + nSubs + ' subredes desde una red de clase ' + cls + ' (máximo ' + Math.pow(2, hostBits) + ').</div>'; 
        return; 
    }

// Calcula el nuevo prefijo y mascara de subred
    const newPrefix = defaultPrefix + neededBits;
    const newMask = prefixToMask(newPrefix);
    const subnetSize = Math.pow(2, 32 - newPrefix); // Cantidad de direcciones por subred

// Calcula la direccion de red original usando la mascara por clase
    const classMask = prefixToMask(defaultPrefix);
    const networkBase = (ipInt & classMask) >>> 0;

// Calcula el maximo de subredes posibles
    const maxPossible = Math.pow(2, hostBits);

    // Genera la salida de resumen
    let html = `<div class="summary">
        <p><strong>Resumen de la configuración:</strong></p>
        <p>Clase detectada: <span class="highlight">${cls}</span> | Máscara por defecto: <span class="highlight">/${defaultPrefix}</span> | Subredes solicitadas: <span class="highlight">${nSubs}</span></p>
        <p>Nueva máscara: <span class="highlight">/${newPrefix} (${intToIp(newMask)})</span> | Direcciones por subred: <span class="highlight">${subnetSize}</span> | Máximo de subredes posibles: <span class="highlight">${maxPossible}</span></p>
    </div>`;

// Si el modo es "count", solo muestra informacion sin generar la tabla
    if (mode === 'count') {
        html += `<div class="info-box">
            <p>Se requiere añadir <span class="highlight">${neededBits}</span> bits para crear al menos ${nSubs} subredes.</p>
            <p>Nueva máscara: <span class="highlight">/${newPrefix} (${intToIp(newMask)})</span></p>
        </div>`;
        out.innerHTML = html; 
        return;
    }

// Genera la tabla de subredes - no genera mas de nSubs ni de maxPossible
    const toGenerate = Math.min(nSubs, maxPossible);
    html += `<h3>Tabla de Subredes (${toGenerate} subredes generadas)</h3>`;
    html += '<table><thead><tr><th>#</th><th>Red</th><th>Prefijo</th><th>Máscara</th><th>Primer Host</th><th>Último Host</th><th>Broadcast</th></tr></thead><tbody>';

// Genera cada fila de la tabla con los datos de cada subred
    for (let i = 0; i < toGenerate; i++) {
        // Calcula la direccion de red de esta subred
        const subnetNetwork = (networkBase + i * subnetSize) >>> 0;
        // Calcula la direccion de broadcast
        const broadcast = (subnetNetwork + subnetSize - 1) >>> 0;
        // Calcula el primer y ultimo host (si existen)
        const firstHost = (subnetSize > 2) ? (subnetNetwork + 1) >>> 0 : null;
        const lastHost = (subnetSize > 2) ? (broadcast - 1) >>> 0 : null;

        html += '<tr>';
        html += `<td>${i + 1}</td>`;
        html += `<td>${intToIp(subnetNetwork)}</td>`;
        html += `<td>/${newPrefix}</td>`;
        html += `<td>${intToIp(newMask)}</td>`;
        html += `<td>${firstHost ? intToIp(firstHost) : '--'}</td>`;
        html += `<td>${lastHost ? intToIp(lastHost) : '--'}</td>`;
        html += `<td>${intToIp(broadcast)}</td>`;
        html += '</tr>';
    }

    html += '</tbody></table>';
    out.innerHTML = html;
}

// Asigna el evento click al boton de calculo
    document.getElementById('calc').addEventListener('click', calc);

// Ejecuta el calculo al cargar la pagina para mostrar un ejemplo
    window.addEventListener('DOMContentLoaded', calc);