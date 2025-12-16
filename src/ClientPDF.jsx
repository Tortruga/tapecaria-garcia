export default function ClientPDF({ client }) {
  if (!client) return null;

  return (
    <div id="pdf-content" style={{ padding: "24px", fontFamily: "Arial" }}>
      <h1 style={{ fontSize: "20px", marginBottom: "16px" }}>
        Orçamento - Tapeçaria Garcia
      </h1>

      <p><strong>Cliente:</strong> {client.fullName}</p>
      <p><strong>Telefone:</strong> {client.phone}</p>

      <hr style={{ margin: "12px 0" }} />

      <p><strong>Serviço:</strong> {Array.isArray(client.serviceType) ? client.serviceType.join(", ") : client.serviceType}</p>
      <p><strong>Tecido:</strong> {client.fabricLocation}</p>
      <p><strong>Espuma:</strong> {client.foamDensity}</p>

      <hr style={{ margin: "12px 0" }} />

      <p><strong>Valor total:</strong> R$ {Number(client.totalValue).toFixed(2)}</p>
      <p><strong>Valor recebido:</strong> R$ {Number(client.amountReceived).toFixed(2)}</p>
      <p><strong>Saldo:</strong> R$ {(client.totalValue - client.amountReceived).toFixed(2)}</p>

      {client.notes && (
        <>
          <hr style={{ margin: "12px 0" }} />
          <p><strong>Observações:</strong></p>
          <p>{client.notes}</p>
        </>
      )}
    </div>
  );
}
