import { Link } from "react-router-dom";

import { useTitle } from "components/PageHeader";
import WalletSearch from "components/WalletSearch";

export default function NotFound() {
  useTitle("Page not found");
  return (
    <>
      <h1 style={{ marginBottom: 8, fontSize: 30 }}>There is no page here</h1>
      <p style={{ marginBottom: 24 }}>
        Go to the <Link to="/">overview of all programs</Link>, or look up a wallet.
      </p>
      <WalletSearch />
    </>
  );
}
