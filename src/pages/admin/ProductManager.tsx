import { useState, useEffect } from 'react';
import { Plus, Edit2, Search, Trash2, FileText, Tag, Check } from 'lucide-react';
import { getProductos, getCategorias, createProducto, updateProducto, deleteProducto } from '../../services/adminService';
import { QuoteModal } from '../../components/admin/QuoteModal';
import { AdminProductCardSkeleton } from '../../components/ui/Skeleton';
import { useLockBodyScroll } from '../../hooks/useLockBodyScroll';
import { useNotification } from '../../context/NotificationContext';

interface Producto {
  id: string;
  nombre: string;
  descripcion: string;
  precio_unitario: string;
  precio_con_descuento?: string | null;
  descuento_activo?: boolean;
  descuento_porcentaje?: string | number;
  categoria_nombre: string;
  imagen_url?: string;
  estado?: boolean;
}

export function ProductManager() {
  const { showNotification } = useNotification();
  const [productos, setProductos] = useState<Producto[]>([]);
  const [categorias, setCategorias] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isQuoteModalOpen, setIsQuoteModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [imagenFile, setImagenFile] = useState<File | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [discountDrafts, setDiscountDrafts] = useState<Record<string, string>>({});
  const [savingDiscountId, setSavingDiscountId] = useState<string | null>(null);

  useLockBodyScroll(isModalOpen || isQuoteModalOpen);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  // Prevenir scroll del fondo al abrir modales
  useEffect(() => {
    if (isModalOpen || isQuoteModalOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'auto';
    }
    return () => {
      document.body.style.overflow = 'auto';
    };
  }, [isModalOpen, isQuoteModalOpen]);
  const [formData, setFormData] = useState({
    nombre: '',
    codigo_sku: '',
    descripcion: '',
    precio_unitario: '',
    unidad_minima: 1,
    categoria: '',
    imagen_url: '',
    estado: true,
    descuento_activo: false,
    descuento_porcentaje: ''
  });

  const fetchData = async () => {
    try {
      setLoading(true);
      const [prodData, catData] = await Promise.all([
        getProductos(),
        getCategorias()
      ]);
      console.log('API Productos:', prodData);
      setProductos(prodData);
      setCategorias(catData);
      if (catData.length > 0) {
        setFormData(prev => ({ ...prev, categoria: catData[0].id }));
      }
    } catch (error) {
      console.error("Error fetching data", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleEdit = (prod: Producto) => {
    // Buscar la categoría ID original usando el nombre o simplemente resetear.
    // Lo ideal sería tener categoria_id en el modelo, pero usaremos el primero o lo buscamos
    const cat = categorias.find(c => c.nombre === prod.categoria_nombre);
    
    setFormData({
      nombre: prod.nombre,
      codigo_sku: prod.id, // Suponiendo que viene en los datos o no lo editamos
      descripcion: prod.descripcion || '',
      precio_unitario: prod.precio_unitario,
      unidad_minima: 1,
      categoria: cat ? cat.id : (categorias.length > 0 ? categorias[0].id : ''),
      imagen_url: prod.imagen_url || '',
      estado: prod.estado !== undefined ? prod.estado : true,
      descuento_activo: Boolean(prod.descuento_activo),
      descuento_porcentaje: prod.descuento_porcentaje && Number(prod.descuento_porcentaje) > 0 ? String(Number(prod.descuento_porcentaje)) : ''
    });
    setEditingId(prod.id);
    setImagenFile(null);
    setIsModalOpen(true);
  };

  const handleAddNew = () => {
    setFormData({ nombre: '', codigo_sku: '', descripcion: '', precio_unitario: '', unidad_minima: 1, categoria: categorias.length > 0 ? categorias[0].id : '', imagen_url: '', estado: true, descuento_activo: false, descuento_porcentaje: '' });
    setEditingId(null);
    setImagenFile(null);
    setIsModalOpen(true);
  };

  const handleDelete = async (id: string) => {
    if (window.confirm("¿Estás seguro de que deseas eliminar este producto permanentemente?")) {
      try {
        await deleteProducto(id);
        setIsModalOpen(false);
        fetchData();
      } catch (error: any) {
        alert("Error al eliminar producto: " + error.message);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const data = new FormData();
      data.append('nombre', formData.nombre);
      if (!editingId) data.append('codigo_sku', formData.codigo_sku); // SKU is usually required on create
      data.append('descripcion', formData.descripcion);
      data.append('precio_unitario', formData.precio_unitario);
      data.append('unidad_minima', formData.unidad_minima.toString());
      data.append('categoria', formData.categoria);
      data.append('estado', formData.estado ? 'true' : 'false');
      const pct = Math.min(Math.max(parseFloat(formData.descuento_porcentaje) || 0, 0), 99);
      data.append('descuento_activo', formData.descuento_activo && pct > 0 ? 'true' : 'false');
      data.append('descuento_porcentaje', pct.toFixed(2));
      
      if (imagenFile) {
        data.append('imagen', imagenFile);
      }

      if (editingId) {
        await updateProducto(editingId, data);
        showNotification('success', 'Producto actualizado correctamente');
      } else {
        await createProducto(data);
        showNotification('success', 'Producto creado correctamente');
      }
      
      setIsModalOpen(false);
      fetchData();
    } catch (error: any) {
      console.error("Error guardando producto:", error);
      alert(`Error al guardar producto: ${error.message}`);
    }
  };

  const handleToggleEstado = async (prod: Producto, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const newEstado = prod.estado === false ? true : false;
      await updateProducto(prod.id, { estado: newEstado });
      setProductos(prev => prev.map(p => p.id === prod.id ? { ...p, estado: newEstado } : p));
    } catch (error: any) {
      console.error("Error al cambiar estado:", error);
      alert(`Error al cambiar estado: ${error.message}`);
    }
  };

  const handleToggleCardDiscount = async (prod: Producto, e: React.MouseEvent) => {
    e.stopPropagation();
    const isCurrentlyOpen = Boolean(prod.descuento_activo) || discountDrafts[prod.id] !== undefined;

    if (isCurrentlyOpen) {
      // Desactivar descuento
      setDiscountDrafts(prev => {
        const next = { ...prev };
        delete next[prod.id];
        return next;
      });
      if (prod.descuento_activo) {
        try {
          setSavingDiscountId(prod.id);
          const updated = await updateProducto(prod.id, { descuento_activo: false });
          setProductos(prev => prev.map(p => p.id === prod.id ? { ...p, ...updated } : p));
          showNotification('success', `Descuento desactivado para ${prod.nombre}`);
        } catch (error: any) {
          console.error("Error al desactivar descuento:", error);
          showNotification('error', `Error al desactivar descuento: ${error.message}`);
        } finally {
          setSavingDiscountId(null);
        }
      }
    } else {
      // Abrir editor de descuento en la tarjeta
      const currentPct = Number(prod.descuento_porcentaje || 0);
      setDiscountDrafts(prev => ({
        ...prev,
        [prod.id]: currentPct > 0 ? String(currentPct) : '10'
      }));
    }
  };

  const handleSaveCardDiscount = async (prod: Producto, e?: React.FormEvent | React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    const raw = discountDrafts[prod.id] ?? String(Number(prod.descuento_porcentaje || 0));
    const pct = Math.min(Math.max(parseFloat(raw) || 0, 0), 99);
    if (pct <= 0) {
      alert('Ingresa un porcentaje de descuento mayor a 0%');
      return;
    }
    try {
      setSavingDiscountId(prod.id);
      const updated = await updateProducto(prod.id, {
        descuento_activo: true,
        descuento_porcentaje: pct.toFixed(2)
      });
      setProductos(prev => prev.map(p => p.id === prod.id ? { ...p, ...updated } : p));
      setDiscountDrafts(prev => ({ ...prev, [prod.id]: String(pct) }));
      showNotification('success', `Descuento del ${pct}% aplicado a ${prod.nombre}`);
    } catch (error: any) {
      console.error("Error al guardar descuento:", error);
      showNotification('error', `Error al guardar descuento: ${error.message}`);
    } finally {
      setSavingDiscountId(null);
    }
  };

  const filteredProducts = productos.filter(prod => {
    const matchesSearch = prod.nombre.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          (prod.descripcion && prod.descripcion.toLowerCase().includes(searchTerm.toLowerCase()));
    
    // Check if category matches. We use categoria_nombre to compare.
    const matchesCategory = selectedCategory === 'all' || prod.categoria_nombre === selectedCategory;
    
    return matchesSearch && matchesCategory;
  }).sort((a, b) => {
    const aActive = a.estado !== false;
    const bActive = b.estado !== false;
    if (aActive === bActive) {
      return a.nombre.localeCompare(b.nombre);
    }
    return aActive ? -1 : 1;
  });

  return (
    <div className="max-w-7xl mx-auto pt-2 pb-8 md:pt-4 md:pb-8 mb-20 transition-colors duration-300">
      <QuoteModal 
        isOpen={isQuoteModalOpen} 
        onClose={() => setIsQuoteModalOpen(false)} 
        productos={productos.filter(p => p.estado !== false)} 
      />
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-16 mt-8">
        <div>
          <h2 className="text-sm tracking-[0.3em] text-tertiary dark:text-[#e3b54a] font-bold uppercase mb-2">Colección</h2>
          <h1 className="text-5xl md:text-7xl font-headline-xl text-primary dark:text-white">Productos.</h1>
        </div>
        <div className="flex gap-4">
          <button 
            onClick={() => setIsQuoteModalOpen(true)}
            className="bg-white dark:bg-black text-tertiary dark:text-[#e3b54a] border border-outline-variant/30 dark:border-white/10 px-6 py-3 rounded-full font-bold flex items-center gap-2 hover:bg-gray-50 dark:hover:bg-white/5 transition-all shadow-sm"
          >
            <FileText className="w-5 h-5" /> Cotizar
          </button>
          <button 
            onClick={handleAddNew}
            className="bg-primary-container dark:bg-[#e3b54a] text-white dark:text-black px-6 py-3 rounded-full font-bold flex items-center gap-2 hover:bg-tertiary dark:hover:bg-white transition-all shadow-md dark:shadow-[0_0_20px_rgba(227,181,74,0.3)]"
          >
            <Plus className="w-5 h-5" /> Agregar Nuevo
          </button>
        </div>
      </div>

      {/* Toolbar & Filters */}
      <div className="flex flex-col gap-6 mb-12 border-b border-outline-variant/50 dark:border-white/10 pb-6">
        {/* Search Bar */}
        <div className="flex items-center gap-4">
          <div className="relative flex-grow max-w-md">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-on-surface-variant/50 dark:text-white/40" />
            <input 
              type="text" 
              placeholder="Buscar por nombre o descripción..." 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-white dark:bg-black border border-outline-variant dark:border-white/10 rounded-full py-3 pl-12 pr-6 text-on-surface dark:text-white focus:outline-none focus:border-tertiary dark:focus:border-[#e3b54a] transition-colors shadow-sm dark:shadow-none"
            />
          </div>
        </div>

        {/* Category Pills */}
        <div className="flex flex-wrap gap-2 items-center">
          <button
            onClick={() => setSelectedCategory('all')}
            className={`px-5 py-2 rounded-full text-sm font-bold transition-all duration-300 border ${
              selectedCategory === 'all' 
                ? 'bg-tertiary text-white border-tertiary dark:bg-[#e3b54a] dark:text-black dark:border-[#e3b54a] shadow-md scale-105' 
                : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50 hover:border-gray-300 shadow-sm dark:bg-black/40 dark:border-white/10 dark:text-white/70 dark:hover:bg-white/10 hover:text-black'
            }`}
          >
            Todos
          </button>
          {categorias.map(cat => (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.nombre)}
              className={`px-5 py-2 rounded-full text-sm font-bold transition-all duration-300 border ${
                selectedCategory === cat.nombre 
                  ? 'bg-tertiary text-white border-tertiary dark:bg-[#e3b54a] dark:text-black dark:border-[#e3b54a] shadow-md scale-105' 
                  : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50 hover:border-gray-300 shadow-sm dark:bg-black/40 dark:border-white/10 dark:text-white/70 dark:hover:bg-white/10 hover:text-black'
              }`}
            >
              {cat.nombre}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3 md:gap-8">
          {Array.from({ length: 8 }).map((_, i) => (
            <AdminProductCardSkeleton key={i} />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3 md:gap-8">
          {filteredProducts.map(prod => {
            const hasActiveDiscount = Boolean(prod.descuento_activo && Number(prod.descuento_porcentaje) > 0);
            const isDiscountExpanded = hasActiveDiscount || discountDrafts[prod.id] !== undefined;
            const draftPct = discountDrafts[prod.id] ?? (Number(prod.descuento_porcentaje || 0) > 0 ? String(Number(prod.descuento_porcentaje)) : '');
            const basePrice = parseFloat(prod.precio_unitario || '0');
            const discountedPrice = prod.precio_con_descuento
              ? parseFloat(prod.precio_con_descuento)
              : basePrice * (1 - (Number(prod.descuento_porcentaje || 0) / 100));

            return (
            <div key={prod.id} className={`group relative flex flex-col bg-white dark:bg-[#0f0f0f] border border-outline-variant/80 dark:border-white/5 rounded-xl md:rounded-2xl overflow-hidden hover:border-tertiary/60 dark:hover:border-[#e3b54a]/50 transition-all duration-500 shadow-md hover:shadow-xl dark:shadow-none ${prod.estado === false ? 'opacity-60 grayscale' : ''}`}>
              
              <button
                onClick={(e) => handleToggleEstado(prod, e)}
                className={`absolute top-3 left-3 md:top-4 md:left-4 z-40 w-10 h-5 rounded-full transition-colors duration-300 flex items-center px-0.5 shadow-md ${
                  prod.estado !== false ? 'bg-emerald-500 hover:bg-emerald-600' : 'bg-red-400 dark:bg-red-900/50 hover:bg-red-500'
                }`}
                title={prod.estado !== false ? "Deshabilitar" : "Habilitar"}
              >
                <div className={`w-4 h-4 rounded-full bg-white shadow-sm transition-transform duration-300 ${
                  prod.estado !== false ? 'translate-x-5' : 'translate-x-0'
                }`} />
              </button>

              {/* Product Image Placeholder */}
              <div className="aspect-square bg-[#f5f1e6] dark:bg-[#1a1a1a] p-4 md:p-8 flex items-center justify-center relative overflow-hidden">
                <div className="absolute inset-0 bg-gradient-to-t from-black/5 dark:from-[#0f0f0f] to-transparent z-10"></div>
                
                {/* Simulated product photo area */}
                <div className="w-3/4 h-3/4 bg-white/40 dark:bg-[#e3b54a]/10 rounded-full blur-2xl absolute"></div>
                <img 
                  src={prod.imagen_url && prod.imagen_url !== "null" ? prod.imagen_url : "/sweet_logo.jpg"} 
                  alt={prod.nombre} 
                  onError={(e) => {
                    const target = e.target as HTMLImageElement;
                    target.onerror = null;
                    target.src = "/sweet_logo.jpg";
                    target.className = "w-24 md:w-40 relative z-20 drop-shadow-md opacity-60 dark:opacity-30 mix-blend-multiply dark:mix-blend-screen dark:grayscale";
                  }}
                  className={`w-24 md:w-40 relative z-20 drop-shadow-md ${prod.imagen_url && prod.imagen_url !== "null" ? 'object-contain h-full' : 'opacity-60 dark:opacity-30 mix-blend-multiply dark:mix-blend-screen dark:grayscale'}`}
                />

                {/* Badge de descuento activo */}
                {hasActiveDiscount && (
                  <span className="absolute bottom-3 left-3 z-30 bg-rose-600 text-white text-[10px] md:text-xs font-extrabold px-2 py-0.5 rounded-full shadow-md">
                    -{Number(prod.descuento_porcentaje)}%
                  </span>
                )}
                
                {/* Botón de Editar: siempre visible en móvil, hover en escritorio */}
                <button
                  onClick={() => handleEdit(prod)}
                  title="Editar producto"
                  aria-label="Editar producto"
                  className="absolute top-3 right-3 md:top-4 md:right-4 z-30 bg-white/95 dark:bg-black/75 backdrop-blur-md p-2 md:p-3 rounded-full text-tertiary dark:text-[#e3b54a] opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-all hover:bg-tertiary hover:text-white dark:hover:bg-[#e3b54a] dark:hover:text-black shadow-md border border-outline-variant/40 dark:border-white/15"
                >
                  <Edit2 className="w-3.5 h-3.5 md:w-4 md:h-4" />
                </button>
              </div>

              <div className="p-3 md:p-6 flex flex-col flex-1 relative z-20 bg-white dark:bg-transparent -mt-2 rounded-t-xl md:rounded-t-2xl shadow-[0_-10px_20px_rgba(0,0,0,0.02)] dark:shadow-none border-t border-outline-variant/30 dark:border-transparent pt-3 md:pt-4">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-2 md:mb-3 gap-1 md:gap-0">
                  <span className="text-[8px] md:text-[10px] tracking-widest uppercase text-tertiary dark:text-[#e3b54a] font-bold bg-surface dark:bg-[#0f0f0f] px-2 md:px-3 py-1 md:py-1.5 rounded-full border border-outline-variant/50 dark:border-white/5 line-clamp-1">
                    {prod.categoria_nombre}
                  </span>
                  {hasActiveDiscount ? (
                    <div className="flex flex-col items-start md:items-end leading-tight">
                      <span className="text-[10px] md:text-xs text-on-surface-variant/60 dark:text-white/40 line-through">
                        L {basePrice.toFixed(2)}
                      </span>
                      <span className="text-sm md:text-xl font-bold text-rose-600 dark:text-rose-400">
                        L {discountedPrice.toFixed(2)}
                      </span>
                    </div>
                  ) : (
                    <span className="text-sm md:text-xl font-bold text-primary dark:text-white">L {basePrice.toFixed(2)}</span>
                  )}
                </div>
                <h3 className="text-sm md:text-2xl font-headline-lg text-primary dark:text-white mb-1 md:mb-2 line-clamp-2 md:line-clamp-1 group-hover:text-tertiary dark:group-hover:text-[#e3b54a] transition-colors">{prod.nombre}</h3>
                <p className="text-on-surface-variant/80 dark:text-white/40 text-[10px] md:text-sm line-clamp-2 md:line-clamp-2 leading-relaxed mb-3">{prod.descripcion}</p>

                {/* Apartado de Descuento dentro de la tarjeta */}
                <div className="mt-auto pt-2.5 border-t border-outline-variant/30 dark:border-white/10">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1 text-[10px] md:text-xs font-bold uppercase tracking-wider text-on-surface-variant dark:text-white/70">
                      <Tag className="w-3 h-3 text-tertiary dark:text-[#e3b54a]" />
                      Descuento
                    </span>
                    <button
                      type="button"
                      disabled={savingDiscountId === prod.id}
                      onClick={(e) => handleToggleCardDiscount(prod, e)}
                      className={`shrink-0 w-10 h-5 rounded-full transition-colors duration-300 flex items-center px-0.5 shadow-sm ${
                        isDiscountExpanded ? 'bg-emerald-500 hover:bg-emerald-600' : 'bg-gray-300 dark:bg-gray-600 hover:bg-gray-400'
                      }`}
                      title={isDiscountExpanded ? 'Desactivar descuento' : 'Activar descuento'}
                    >
                      <div className={`w-4 h-4 rounded-full bg-white shadow-sm transition-transform duration-300 ${
                        isDiscountExpanded ? 'translate-x-5' : 'translate-x-0'
                      }`} />
                    </button>
                  </div>

                  {isDiscountExpanded && (
                    <form
                      onSubmit={(e) => handleSaveCardDiscount(prod, e)}
                      className="mt-2 flex items-center gap-1.5"
                    >
                      <div className="relative flex-1">
                        <input
                          type="number"
                          min="1"
                          max="99"
                          step="0.5"
                          placeholder="10"
                          value={draftPct}
                          onChange={(e) => setDiscountDrafts(prev => ({ ...prev, [prod.id]: e.target.value }))}
                          className="w-full bg-surface dark:bg-[#1a1a1a] border border-outline-variant/50 dark:border-white/15 rounded-lg py-1 pl-2 pr-6 text-xs font-bold text-on-surface dark:text-white focus:outline-none focus:border-tertiary dark:focus:border-[#e3b54a]"
                        />
                        <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-bold text-on-surface-variant/60 dark:text-white/50">%</span>
                      </div>
                      <button
                        type="submit"
                        disabled={savingDiscountId === prod.id}
                        title="Aplicar descuento"
                        className="p-1.5 rounded-lg bg-tertiary text-white dark:bg-[#e3b54a] dark:text-black hover:opacity-90 transition-opacity disabled:opacity-50"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    </form>
                  )}
                </div>
              </div>
            </div>
            );
          })}
        </div>
      )}

      {/* Modal Agregar Producto */}
      {isModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-2 sm:p-4 md:p-6 bg-black/60 backdrop-blur-sm">
          <div className="bg-surface dark:bg-[#0f0f0f] w-full max-w-2xl rounded-2xl md:rounded-3xl shadow-2xl border border-outline-variant/30 dark:border-white/10 relative max-h-[90vh] flex flex-col overflow-hidden">
            
            {/* Header del modal fijo */}
            <div className="p-5 md:p-6 border-b border-outline-variant/30 dark:border-white/10 shrink-0 bg-surface dark:bg-[#0f0f0f] z-10 flex justify-between items-center">
              <h2 className="text-xl md:text-2xl font-bold text-primary dark:text-white">
                {editingId ? 'Editar Producto' : 'Nuevo Producto'}
              </h2>
              <button onClick={() => setIsModalOpen(false)} className="w-8 h-8 flex items-center justify-center rounded-full bg-surface-variant/50 text-on-surface hover:bg-red-500 hover:text-white transition-colors">
                ✕
              </button>
            </div>
            
            {/* Cuerpo scrollable del modal */}
            <form onSubmit={handleSubmit} className="flex flex-col overflow-hidden flex-1">
              <div className="p-5 md:p-8 overflow-y-auto flex-1 space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="md:col-span-2">
                    <label className="block text-xs font-semibold mb-1.5 text-on-surface-variant dark:text-white/60 uppercase tracking-wide">Nombre del Producto</label>
                    <input required type="text" value={formData.nombre} onChange={e => setFormData({...formData, nombre: e.target.value})} className="w-full bg-white dark:bg-[#1a1a1a] border border-outline-variant/50 dark:border-white/10 rounded-xl py-3 px-4 text-sm text-on-surface dark:text-white focus:outline-none focus:ring-2 focus:ring-tertiary/50 dark:focus:ring-[#e3b54a]/50 transition-all shadow-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1.5 text-on-surface-variant dark:text-white/60 uppercase tracking-wide">Código SKU</label>
                    <input required type="text" value={formData.codigo_sku} onChange={e => setFormData({...formData, codigo_sku: e.target.value})} className="w-full bg-white dark:bg-[#1a1a1a] border border-outline-variant/50 dark:border-white/10 rounded-xl py-3 px-4 text-sm text-on-surface dark:text-white focus:outline-none focus:ring-2 focus:ring-tertiary/50 transition-all shadow-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1.5 text-on-surface-variant dark:text-white/60 uppercase tracking-wide">Categoría</label>
                    <select required value={formData.categoria} onChange={e => setFormData({...formData, categoria: e.target.value})} className="w-full bg-white dark:bg-[#1a1a1a] border border-outline-variant/50 dark:border-white/10 rounded-xl py-3 px-4 text-sm text-on-surface dark:text-white focus:outline-none focus:ring-2 focus:ring-tertiary/50 transition-all shadow-sm appearance-none">
                      {categorias.map(cat => <option key={cat.id} value={cat.id}>{cat.nombre}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1.5 text-on-surface-variant dark:text-white/60 uppercase tracking-wide">Precio Unitario (L)</label>
                    <input required type="number" step="0.01" value={formData.precio_unitario} onChange={e => setFormData({...formData, precio_unitario: e.target.value})} className="w-full bg-white dark:bg-[#1a1a1a] border border-outline-variant/50 dark:border-white/10 rounded-xl py-3 px-4 text-sm text-on-surface dark:text-white focus:outline-none focus:ring-2 focus:ring-tertiary/50 transition-all shadow-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1.5 text-on-surface-variant dark:text-white/60 uppercase tracking-wide">Unidad Mínima</label>
                    <input required type="number" min="1" value={formData.unidad_minima} onChange={e => setFormData({...formData, unidad_minima: Number(e.target.value)})} className="w-full bg-white dark:bg-[#1a1a1a] border border-outline-variant/50 dark:border-white/10 rounded-xl py-3 px-4 text-sm text-on-surface dark:text-white focus:outline-none focus:ring-2 focus:ring-tertiary/50 transition-all shadow-sm" />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-xs font-semibold mb-1.5 text-on-surface-variant dark:text-white/60 uppercase tracking-wide">Descripción</label>
                    <textarea rows={3} value={formData.descripcion} onChange={e => setFormData({...formData, descripcion: e.target.value})} className="w-full bg-white dark:bg-[#1a1a1a] border border-outline-variant/50 dark:border-white/10 rounded-xl py-3 px-4 text-sm text-on-surface dark:text-white focus:outline-none focus:ring-2 focus:ring-tertiary/50 transition-all shadow-sm resize-none"></textarea>
                  </div>
                  
                  <div className="md:col-span-2 flex items-center justify-between gap-4 bg-surface-variant/30 dark:bg-[#1a1a1a] p-5 rounded-2xl border border-outline-variant/40 dark:border-white/10 mt-1">
                    <div className="min-w-0">
                      <h3 className="font-bold text-sm text-on-surface dark:text-white">Estado del Producto</h3>
                      <p className="text-xs text-on-surface-variant/70 dark:text-white/50 mt-0.5">Si está deshabilitado, no aparecerá en el catálogo.</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setFormData({...formData, estado: !formData.estado})}
                      className={`relative shrink-0 inline-flex h-7 w-12 items-center rounded-full transition-colors duration-300 ${formData.estado ? 'bg-emerald-500' : 'bg-gray-400 dark:bg-gray-600'}`}
                    >
                      <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-md transition-transform duration-300 ${formData.estado ? 'translate-x-6' : 'translate-x-1'}`} />
                    </button>
                  </div>

                  {/* Apartado de Descuento en el modal */}
                  <div className="md:col-span-2 bg-surface-variant/30 dark:bg-[#1a1a1a] p-5 rounded-2xl border border-outline-variant/40 dark:border-white/10 space-y-4">
                    <div className="flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <h3 className="font-bold text-sm text-on-surface dark:text-white flex items-center gap-2">
                          <Tag className="w-4 h-4 shrink-0 text-tertiary dark:text-[#e3b54a]" />
                          Descuento del Producto
                        </h3>
                        <p className="text-xs text-on-surface-variant/70 dark:text-white/50 mt-0.5">Activa un porcentaje de descuento promocional para este producto.</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setFormData({
                          ...formData,
                          descuento_activo: !formData.descuento_activo,
                          descuento_porcentaje: !formData.descuento_activo && !formData.descuento_porcentaje ? '10' : formData.descuento_porcentaje
                        })}
                        className={`relative shrink-0 inline-flex h-7 w-12 items-center rounded-full transition-colors duration-300 ${formData.descuento_activo ? 'bg-emerald-500' : 'bg-gray-400 dark:bg-gray-600'}`}
                      >
                        <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-md transition-transform duration-300 ${formData.descuento_activo ? 'translate-x-6' : 'translate-x-1'}`} />
                      </button>
                    </div>

                    {formData.descuento_activo && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-outline-variant/30 dark:border-white/10">
                        <div>
                          <label className="block text-xs font-semibold mb-1.5 text-on-surface-variant dark:text-white/60 uppercase tracking-wide">Porcentaje (%)</label>
                          <input
                            type="number"
                            min="1"
                            max="99"
                            step="0.5"
                            value={formData.descuento_porcentaje}
                            onChange={e => setFormData({...formData, descuento_porcentaje: e.target.value})}
                            placeholder="Ej. 10"
                            className="w-full bg-white dark:bg-[#0f0f0f] border border-outline-variant/50 dark:border-white/10 rounded-xl py-2.5 px-4 text-sm text-on-surface dark:text-white focus:outline-none focus:ring-2 focus:ring-tertiary/50 dark:focus:ring-[#e3b54a]/50 transition-all shadow-sm"
                          />
                        </div>
                        <div className="flex flex-col justify-center bg-white/70 dark:bg-black/30 rounded-xl px-4 py-2.5 border border-outline-variant/30 dark:border-white/10">
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-on-surface-variant/70 dark:text-white/50">Precio Final Estimado</span>
                          <div className="flex items-baseline gap-2 mt-0.5">
                            <span className="text-xs line-through text-on-surface-variant/50 dark:text-white/40">
                              L {(parseFloat(formData.precio_unitario) || 0).toFixed(2)}
                            </span>
                            <span className="text-lg font-black text-rose-600 dark:text-rose-400">
                              L {((parseFloat(formData.precio_unitario) || 0) * (1 - Math.min(Math.max(parseFloat(formData.descuento_porcentaje) || 0, 0), 99) / 100)).toFixed(2)}
                            </span>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                  
                  <div className="md:col-span-2 mt-2">
                    <label className="block text-xs font-semibold mb-2 text-on-surface-variant dark:text-white/60 uppercase tracking-wide">Imagen del Producto (PNG transparente)</label>
                    {editingId && formData.imagen_url && !imagenFile && (
                      <div className="mb-4 flex items-center gap-4 bg-surface-variant/20 dark:bg-[#1a1a1a] p-3 rounded-2xl border border-outline-variant/30">
                        <img src={formData.imagen_url} alt="Imagen actual" className="w-16 h-16 object-contain bg-white/50 dark:bg-black/40 rounded-xl shadow-sm" />
                        <p className="text-xs text-tertiary dark:text-[#e3b54a] font-bold uppercase tracking-widest">Imagen Actual</p>
                      </div>
                    )}
                    <input type="file" accept="image/*" onChange={e => setImagenFile(e.target.files?.[0] || null)} className="w-full bg-white dark:bg-[#1a1a1a] border border-outline-variant/50 dark:border-white/10 rounded-xl py-2 px-4 text-sm text-on-surface dark:text-white focus:outline-none focus:ring-2 focus:ring-tertiary/50 transition-all shadow-sm" />
                  </div>
                </div>
              </div>
              
              {/* Footer del modal fijo */}
              <div className="p-5 md:p-6 border-t border-outline-variant/30 dark:border-white/10 shrink-0 bg-surface/50 dark:bg-[#0f0f0f]/80 backdrop-blur-md flex flex-col-reverse md:flex-row justify-between items-center gap-4">
                {editingId ? (
                  <button type="button" onClick={() => handleDelete(editingId)} className="w-full md:w-auto flex items-center justify-center gap-2 px-5 py-2.5 rounded-full text-sm font-bold text-red-500 bg-red-500/10 hover:bg-red-500 hover:text-white transition-colors">
                    <Trash2 className="w-4 h-4" /> Borrar Producto
                  </button>
                ) : <div className="hidden md:block"></div>}
                <div className="flex gap-3 w-full md:w-auto">
                  <button type="button" onClick={() => setIsModalOpen(false)} className="flex-1 md:flex-none px-6 py-2.5 rounded-full text-sm font-bold bg-white dark:bg-[#1a1a1a] border border-outline-variant/50 dark:border-white/10 text-on-surface-variant hover:bg-gray-50 dark:text-white dark:hover:bg-white/5 transition-colors shadow-sm">
                    Cancelar
                  </button>
                  <button type="submit" className="flex-1 md:flex-none px-8 py-2.5 rounded-full text-sm font-bold bg-primary text-white hover:bg-tertiary dark:bg-[#e3b54a] dark:text-black dark:hover:bg-white transition-colors shadow-md">
                    Guardar
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
