// services/adminService.ts

// Usaremos un wrapper simple de fetch que inyecte el token
const API_URL = import.meta.env.VITE_API_URL || `http://${window.location.hostname}:8000/api`;

function getAuthHeaders() {
  const token = localStorage.getItem('vinz_token');
  return {
    'Content-Type': 'application/json',
    ...(token ? { 'Authorization': `Bearer ${token}` } : {})
  };
}

// ==========================================
// CLIENTES
// ==========================================
export async function getClientes() {
  const response = await fetch(`${API_URL}/clientes/`, {
    headers: getAuthHeaders(),
  });
  if (!response.ok) throw new Error('Error al obtener clientes');
  const data = await response.json();
  return data.results || data;
}

export async function updateCliente(id: string, data: any) {
  const response = await fetch(`${API_URL}/clientes/${id}/`, {
    method: 'PATCH',
    headers: getAuthHeaders(),
    body: JSON.stringify(data),
  });
  if (!response.ok) throw new Error('Error al actualizar cliente');
  return response.json();
}
export async function createCliente(data: any) {
  const response = await fetch(`${API_URL}/clientes/`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(data),
  });
  if (!response.ok) throw new Error('Error al crear cliente');
  return response.json();
}

export async function createClienteAdmin(data: any) {
  const response = await fetch(`${API_URL}/clientes/registrar_cliente_admin/`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(data),
  });
  if (!response.ok) throw new Error('Error al crear cliente desde admin');
  return response.json();
}

// ==========================================
// CATEGORIAS
// ==========================================
const _cache = {
  categorias: { data: null as any, time: 0 }
};

export async function getCategorias() {
  if (_cache.categorias.data && Date.now() - _cache.categorias.time < 30 * 60 * 1000) {
    return _cache.categorias.data;
  }
  const response = await fetch(`${API_URL}/categorias/`, {
    headers: getAuthHeaders(),
  });
  if (!response.ok) throw new Error('Error al obtener categorias');
  const data = await response.json();
  const result = data.results || data;
  _cache.categorias = { data: result, time: Date.now() };
  return result;
}

// ==========================================
// PRODUCTOS
// ==========================================
export async function getProductos() {
  const response = await fetch(`${API_URL}/productos/`, {
    headers: getAuthHeaders(),
  });
  if (!response.ok) throw new Error('Error al obtener productos');
  const data = await response.json();
  return data.results || data;
}

export async function createProducto(data: FormData | any) {
  const isFormData = data instanceof FormData;
  const headers = getAuthHeaders();
  if (isFormData) {
    // @ts-ignore
    delete headers['Content-Type']; // El navegador lo asigna con el boundary correcto
  }
  
  const response = await fetch(`${API_URL}/productos/`, {
    method: 'POST',
    headers: headers,
    body: isFormData ? data : JSON.stringify(data),
  });
  if (!response.ok) {
    const errText = await response.text();
    throw new Error(errText);
  }
  return response.json();
}

export async function updateProducto(id: string, data: FormData | any) {
  const isFormData = data instanceof FormData;
  const headers = getAuthHeaders();
  if (isFormData) {
    // @ts-ignore
    delete headers['Content-Type'];
  }
  
  const response = await fetch(`${API_URL}/productos/${id}/`, {
    method: 'PATCH',
    headers: headers,
    body: isFormData ? data : JSON.stringify(data),
  });
  if (!response.ok) {
    const errText = await response.text();
    throw new Error(errText);
  }
  return response.json();
}

export async function deleteProducto(id: string) {
  const response = await fetch(`${API_URL}/productos/${id}/`, {
    method: 'DELETE',
    headers: getAuthHeaders(),
  });
  if (!response.ok) throw new Error('Error al eliminar producto');
  return true;
}

// ==========================================
// PEDIDOS
// ==========================================
export async function getPedidos() {
  const response = await fetch(`${API_URL}/pedidos/`, {
    headers: getAuthHeaders(),
  });
  if (!response.ok) throw new Error('Error al obtener pedidos');
  const data = await response.json();
  return data.results || data;
}

export async function updateEstadoPedido(id: string, estado: string) {
  const response = await fetch(`${API_URL}/pedidos/${id}/`, {
    method: 'PATCH',
    headers: getAuthHeaders(),
    body: JSON.stringify({ estado }),
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error('Error al actualizar estado del pedido: ' + text);
  }
  return response.json();
}

// Procedimiento Transaccional
export async function crearPedidoCompleto(data: { cliente_id: string, notas: string, detalles: { producto_id: string, cantidad: number }[] }) {
  const response = await fetch(`${API_URL}/pedidos/crear_completo/`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(data),
  });
  if (!response.ok) throw new Error('Error al procesar el pedido transaccional');
  return response.json();
}

// ==========================================
// CONFIGURACIÓN SAR
// ==========================================
export async function getSARConfig() {
  const response = await fetch(`${API_URL}/sar-config/`, {
    headers: getAuthHeaders(),
  });
  if (!response.ok) throw new Error('Error al obtener configuración SAR');
  return response.json();
}

export async function updateSARConfig(data: any) {
  const response = await fetch(`${API_URL}/sar-config/`, {
    method: 'PUT',
    headers: getAuthHeaders(),
    body: JSON.stringify(data),
  });
  if (!response.ok) throw new Error('Error al actualizar configuración SAR');
  return response.json();
}

// ==========================================
// CONFIGURACION DE ENTREGAS
// ==========================================
export async function getConfiguracionesEntrega() {
  const response = await fetch(`${API_URL}/configuraciones-entrega/`, {
    headers: getAuthHeaders(),
  });
  if (!response.ok) throw new Error('Error al obtener configuración de entregas');
  return response.json();
}

export async function updateConfiguracionesEntrega(data: any) {
  const response = await fetch(`${API_URL}/configuraciones-entrega/`, {
    method: 'PUT',
    headers: getAuthHeaders(),
    body: JSON.stringify(data),
  });
  if (!response.ok) throw new Error('Error al actualizar configuración de entregas');
  return response.json();
}
export async function updateOrderQuantities(id: string, detalles: any[], motivo: string) {
  const response = await fetch(`${API_URL}/pedidos/${id}/update_quantities/`, {
    method: 'PATCH',
    headers: getAuthHeaders(),
    body: JSON.stringify({ detalles, motivo }),
  });
  if (!response.ok) {
    let msg = "Error al actualizar cantidades";
    try {
        const errorData = await response.json();
        if (errorData && errorData[0]) msg = errorData[0];
    } catch (e) {
        msg = await response.text();
    }
    throw new Error(msg);
  }
  return response.json();
}

export async function addDetallePedido(data: { pedido: string | number, producto: string | number, cantidad: number }) {
  const response = await fetch(`${API_URL}/detalles-pedido/`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(data),
  });
  if (!response.ok) {
    const errText = await response.text();
    throw new Error(errText);
  }
  return response.json();
}


export async function updateFactura(id: string, data: { fecha_emision?: string; numero_fiscal?: string }) {
  const response = await fetch(`${API_URL}/facturas/${id}/`, {
    method: 'PATCH',
    headers: getAuthHeaders(),
    body: JSON.stringify(data),
  });
  if (!response.ok) {
    const errText = await response.text();
    throw new Error(errText);
  }
  return response.json();
}
