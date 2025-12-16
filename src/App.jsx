import React, { useEffect, useState } from "react";
import "./App.css"; // Tailwind CSS
import html2pdf from "html2pdf.js";
import ClientPDF from "./ClientPDF";

// App Tapeçaria - Single-file React component (corrigido e funcional)
// Uso: cole em um projeto Create React App / Vite. Mantive inputs controlados
// e adicionei proteção para evitar warnings uncontrolled -> controlled.

export default function TapecariaApp() {
  const STORAGE_KEY = "tapecaria_clients_v1";

  // Valores padrão todos inicializados explicitamente (strings/arrays/booleans)
  const emptyForm = {
    id: null,
    fullName: "",
    phone: "",
    cep: "",
    street: "",
    number: "",
    district: "",
    city: "",
    uf: "",
    address: "",
    serviceType: [],
    fabricLocation: "vs",
    foamDensity: "",
    densities: [],
    estimateDone: false,
    pickupDate: "",
    deliveryDate: "",
    totalValue: "",
    amountReceived: "",
    notes: "",
  };

  const [form, setForm] = useState({ ...emptyForm });
  const [clients, setClients] = useState([]);
  const [editing, setEditing] = useState(false);
  const [filter, setFilter] = useState("");
  const [newDensity, setNewDensity] = useState("");
  const [selectedClient, setSelectedClient] = useState(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setClients(JSON.parse(raw));
    } catch (e) {
      console.error("Erro ao recuperar localStorage:", e);
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(clients));
    } catch (e) {
      console.error("Erro ao salvar localStorage:", e);
    }
  }, [clients]);

  // Mantém todos os inputs como controlados
  function handleChange(e) {
    const { name, value, type, checked } = e.target;

    // checkbox múltiplo (ex: serviceType)
    if (type === "checkbox" && Array.isArray(form[name])) {
      setForm((s) => {
        const arr = s[name] || [];
        return {
          ...s,
          [name]: checked ? [...arr, value] : arr.filter((v) => v !== value),
        };
      });
      return;
    }

    // checkbox simples ou inputs normais
    setForm((s) => ({ ...s, [name]: type === "checkbox" ? !!checked : value }));
  }

  function resetForm() {
    setForm({ ...emptyForm });
    setEditing(false);
    setNewDensity("");
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (!String(form.fullName || "").trim() || !String(form.phone || "").trim()) {
      alert("Preencha pelo menos nome completo e telefone.");
      return;
    }

    const payload = {
      ...form,
      id: editing && form.id ? form.id : Date.now().toString(),
      totalValue: form.totalValue === "" ? 0 : Number(form.totalValue),
      amountReceived: form.amountReceived === "" ? 0 : Number(form.amountReceived),
    };

    if (editing) {
      setClients((prev) => prev.map((c) => (c.id === payload.id ? payload : c)));
    } else {
      setClients((prev) => [payload, ...prev]);
    }

    resetForm();
  }

  function handleEdit(id) {
    const c = clients.find((x) => x.id === id);
    if (!c) return;
    setForm({ ...emptyForm, ...c });
    setEditing(true);
  }

  function handleDelete(id) {
    if (!window.confirm("Deseja remover este registro?")) return;
    setClients((prev) => prev.filter((c) => c.id !== id));
    if (editing && form.id === id) resetForm();
  }

  function markEstimate(id, value) {
    setClients((prev) => prev.map((c) => (c.id === id ? { ...c, estimateDone: !!value } : c)));
  }

  function outstanding(c) {
    const total = Number(c.totalValue || 0);
    const rec = Number(c.amountReceived || 0);
    return (total - rec).toFixed(2);
  }

  function exportJSON() {
    const blob = new Blob([JSON.stringify(clients, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "tapecaria_clients.json";
    a.click();
    URL.revokeObjectURL(url);
  }

  function exportCSV() {
    if (!clients.length) return;
    const header = [
      "id",
      "fullName",
      "phone",
      "cep",
      "street",
      "number",
      "district",
      "city",
      "uf",
      "serviceType",
      "fabricLocation",
      "foamDensity",
      "densities",
      "estimateDone",
      "pickupDate",
      "deliveryDate",
      "totalValue",
      "amountReceived",
      "notes",
    ];
    const rows = clients.map((c) =>
      header
        .map((h) => {
          let v = c[h];
          if (v === undefined || v === null) v = "";
          if (Array.isArray(v)) v = v.join(";");
          return `"${String(v).replace(/"/g, '""')}"`;
        })
        .join(",")
    );
    const csv = [header.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "tapecaria_clients.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  const filtered = clients.filter((c) => {
    if (!filter) return true;
    const q = filter.toLowerCase();
    return (
      String(c.fullName || "").toLowerCase().includes(q) ||
      String(c.phone || "").toLowerCase().includes(q) ||
      serviceLabel(c.serviceType).toLowerCase().includes(q)
    );
  });

  function serviceLabel(v) {
    if (Array.isArray(v)) return v.join(", ");
    return v || "";
  }

  function addDensity() {
    if (!newDensity.trim()) return;
    setForm((s) => ({ ...s, densities: [...(s.densities || []), newDensity.trim()] }));
    setNewDensity("");
  }

  function removeDensity(idx) {
    setForm((s) => ({ ...s, densities: (s.densities || []).filter((_, i) => i !== idx) }));
  }

  async function handleFetchCEPFromEvent(e) {
    const cep = (e.target.value || "").replace(/\D/g, "");

    // CEP inválido
    if (cep.length !== 8) return;

    try {
      const res = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
      const data = await res.json();

      if (data.erro) {
        alert("CEP não encontrado.");
        return;
      }

      setForm((prev) => ({
        ...prev,
        street: data.logradouro || "",
        district: data.bairro || "",
        city: data.localidade || "",
        uf: data.uf || "",
      }));
    } catch (err) {
      console.error("Erro ao buscar CEP:", err);
      alert("Erro ao buscar o CEP. Tente novamente.");
    }
  }
  
  function generatePDF() {
    if (!selectedClient) return;

    const element = document.getElementById("pdf-content");
    if (!element) return;

    html2pdf()
      .set({
        margin: 10,
        filename: `orcamento-${selectedClient.fullName}.pdf`,
        image: { type: "jpeg", quality: 0.98 },
        html2canvas: { scale: 2 },
        jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
      })
      .from(element)
      .save();
  }

  

  return (
    
    <div className="min-h-screen bg-gray-50 p-6 page-center">
      <div className="max-w-6xl mx-auto">
        <header className="mb-6">
          <h1 className="text-3xl font-bold">Tapeçaria Garcia</h1>
          <p className="text-sm text-gray-600">Cadastre clientes, orçamentos, datas e valores.</p>
        </header>

        <main className="grid md:grid-cols-3 gap-6">
          <section className="md:col-span-1 bg-white rounded-2xl p-4 shadow-sm">
            <h2 className="font-semibold mb-3">Formulário</h2>
            <form onSubmit={handleSubmit} className="space-y-3" autoComplete="off">
              <div>
                <label className="block text-sm">Nome completo</label>
                <input name="fullName" value={form.fullName ?? ""} onChange={handleChange} className="w-full mt-1 input" />
              </div>

              <div>
                <label className="block text-sm">Telefone</label>
                <input name="phone" value={form.phone ?? ""} onChange={handleChange} className="w-full mt-1 input" />
              </div>

              <div>
                <label className="block text-sm">CEP</label>
                <input name="cep" value={form.cep ?? ""} onChange={handleChange} onBlur={handleFetchCEPFromEvent} className="w-full mt-1 input" placeholder="00000-000" />
              </div>

              <div>
                <label className="block text-sm">Rua</label>
                <input name="street" value={form.street ?? ""} onChange={handleChange} className="w-full mt-1 input" />
              </div>

              <div>
                <label className="block text-sm">Número</label>
                <input name="number" value={form.number ?? ""} onChange={handleChange} className="w-full mt-1 input" />
              </div>

              <div>
                <label className="block text-sm">Bairro</label>
                <input name="district" value={form.district ?? ""} onChange={handleChange} className="w-full mt-1 input" />
              </div>

              <div>
                <label className="block text-sm">Cidade</label>
                <input name="city" value={form.city ?? ""} onChange={handleChange} className="w-full mt-1 input" />
              </div>

              <div>
                <label className="block text-sm">UF</label>
                <input name="uf" value={form.uf ?? ""} onChange={handleChange} className="w-full mt-1 input" />
              </div>

              <div>
                <label className="block text-sm mb-1">Tipo de serviço</label>
                <div className="space-y-1">
                  {["Reforma de sofá", "Sofá sob medida", "Reforma de cadeira", "Poltronas", "Puff", "Cabeceira de cama", "Outros"].map((opt) => (
                    <label key={opt} className="flex items-center gap-2 text-sm">
                      <input type="checkbox" name="serviceType" value={opt} checked={(form.serviceType || []).includes(opt)} onChange={handleChange} />
                      {opt}
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm">Local onde escolheu o tecido</label>
                <select name="fabricLocation" value={form.fabricLocation ?? "vs"} onChange={handleChange} className="w-full mt-1 input">
                  <option value="vs">VS</option>
                  <option value="amazonas">Amazonas</option>
                  <option value="fiama">Fiama</option>
                  <option value="i9">I9</option>
                </select>
              </div>

              <div>
                <label className="block text-sm">Densidade da espuma (manual)</label>
                <input name="foamDensity" value={form.foamDensity ?? ""} onChange={handleChange} className="w-full mt-1 input" placeholder="Ex: D28, D33" />
              </div>

              <div>
                <label className="block text-sm">Densidades adicionais (opcional)</label>
                <div className="flex gap-2 mt-1">
                  <input value={newDensity} onChange={(e) => setNewDensity(e.target.value)} placeholder="Digite ex: D28" className="input" />
                  <button type="button" className="btn" onClick={addDensity}>Adicionar</button>
                </div>
                <div className="mt-2 space-y-1">
                  {(form.densities || []).map((d, i) => (
                    <div key={i} className="flex items-center justify-between bg-gray-100 p-2 rounded">
                      <div>{d}</div>
                      <button type="button" className="btn-ghost" onClick={() => removeDensity(i)}>Remover</button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-3">
                <input id="estimateDone" name="estimateDone" type="checkbox" checked={!!form.estimateDone} onChange={handleChange} />
                <label htmlFor="estimateDone" className="text-sm">Orçamento realizado?</label>
              </div>

              <div>
                <label className="block text-sm">Data retirada</label>
                <input type="date" name="pickupDate" value={form.pickupDate ?? ""} onChange={handleChange} className="w-full mt-1 input" />
              </div>

              <div>
                <label className="block text-sm">Data entrega</label>
                <input type="date" name="deliveryDate" value={form.deliveryDate ?? ""} onChange={handleChange} className="w-full mt-1 input" />
              </div>

              <div>
                <label className="block text-sm">Valor total (R$)</label>
                <input type="number" step="0.01" name="totalValue" value={form.totalValue ?? ""} onChange={handleChange} className="w-full mt-1 input" />
              </div>

              <div>
                <label className="block text-sm">Valor já recebido (R$)</label>
                <input type="number" step="0.01" name="amountReceived" value={form.amountReceived ?? ""} onChange={handleChange} className="w-full mt-1 input" />
              </div>

              <div>
                <label className="block text-sm">Observações</label>
                <textarea name="notes" value={form.notes ?? ""} onChange={handleChange} className="w-full mt-1 input h-20" />
              </div>

              <div className="flex gap-2">
                <button className="btn-primary" type="submit">{editing ? "Salvar alterações" : "Adicionar"}</button>
                <button type="button" className="btn-ghost" onClick={resetForm}>Limpar</button>
              </div>
            </form>
          </section>

          <section className="md:col-span-2 bg-white rounded-2xl p-4 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold">Registros ({clients.length})</h2>
              <div className="flex items-center gap-2">
                <input placeholder="Pesquisar nome, telefone, serviço..." value={filter} onChange={(e) => setFilter(e.target.value)} className="input" />
                <button className="btn" onClick={exportCSV}>Exportar CSV</button>
                <button className="btn" onClick={exportJSON}>Exportar JSON</button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full table-auto text-sm">
                <thead>
                  <tr className="text-left border-b">
                    <th className="py-2">Cliente</th>
                    <th>Serviço</th>
                    <th>Tecido</th>
                    <th>Espuma</th>
                    <th>Retirada</th>
                    <th>Entrega</th>
                    <th>Valor</th>
                    <th>Recebido</th>
                    <th>Faltam</th>
                    <th>Orçamento</th>
                    <th>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((c) => (
                    <tr key={c.id} className="border-b">
                      <td className="py-2">
                        <div className="font-medium">{c.fullName}</div>
                        <div className="text-xs text-gray-500">{c.phone} — {`${c.street || ""}${c.number ? ", " + c.number : ""}${c.district ? ", " + c.district : ""}`}</div>
                      </td>
                      <td data-label="Serviço">{serviceLabel(c.serviceType)}</td>
                      <td className="capitalize">{c.fabricLocation}</td>
                      <td>
                        <div>{c.foamDensity}</div>
                        {c.densities && c.densities.length > 0 && (
                          <div className="text-xs text-gray-500">Adicionais: {c.densities.join(', ')}</div>
                        )}
                      </td>
                      <td>{c.pickupDate || "—"}</td>
                      <td>{c.deliveryDate || "—"}</td>
                      <td>R$ {Number(c.totalValue || 0).toFixed(2)}</td>
                      <td>R$ {Number(c.amountReceived || 0).toFixed(2)}</td>
                      <td>R$ {outstanding(c)}</td>
                      <td>
                        <input type="checkbox" checked={!!c.estimateDone} onChange={(e) => markEstimate(c.id, e.target.checked)} />
                      </td>
                      <td className="py-2">
                        <div className="flex gap-2">
                          <button className="btn" onClick={() => handleEdit(c.id)}>Editar</button>
                          <button className="btn-ghost" onClick={() => handleDelete(c.id)}>Remover</button>
                          <button className="btn" onClick={() => {setSelectedClient(c); setTimeout(generatePDF, 300);}}>PDF</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {filtered.length === 0 && (
                <div className="py-8 text-center text-gray-500">Nenhum registro encontrado.</div>
              )}
            </div>
          </section>
        </main>
          {selectedClient && (
            <div style={{ position: "absolute", left: "-9999px", top: 0 }}>
              <ClientPDF client={selectedClient} />
            </div>
          )}
        <footer className="text-xs text-gray-500 mt-6">Salvo em localStorage do navegador. Use Exportar CSV/JSON para backup.</footer>
      </div>

      <style>{`
        .input{padding:0.5rem;border:1px solid #e5e7eb;border-radius:0.5rem}
        .btn{background:#111827;color:white;padding:0.45rem 0.75rem;border-radius:0.5rem}
        .btn-primary{background:#0b74ff;color:white;padding:0.5rem 0.85rem;border-radius:0.5rem}
        .btn-ghost{background:transparent;border:1px solid #e5e7eb;padding:0.45rem 0.75rem;border-radius:0.5rem}
        table td, table th{padding:0.5rem}
      `}</style>
    </div>
  );
}
