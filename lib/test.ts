// test-ledger.js
const API_URL = "http://localhost:3000/api/ledger/transfer";

async function runConcurrencyTest() {
  console.log("Starting Concurrency Test...");
  
  // Replace these with actual Account IDs from your database
  const toAccount = "504ec1a5-de88-41b4-be2b-b6b8b68879c7";
  const fromAccount = "dc8042d6-dd56-48d3-b2f9-5a33e7b21680";
  const amount = 5000; // $10.00 in cents

  // Create an array of 20 identical transfer requests, each with a UNIQUE idempotency key
  const requests = Array.from({ length: 20 }).map(() => {
    return fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fromAccount,
        toAccount,
        amount,
        idempotencyKey: crypto.randomUUID() // Unique key for each parallel request
      })
    });
  });

  // Fire all 20 requests at the exact same millisecond
  const responses = await Promise.all(requests);
  
  let successCount = 0;
  let failCount = 0;

  for (const res of responses) {
    if (res.status === 200) successCount++;
    else failCount++;
  }

  console.log(`Concurrency Test Results:`);
  console.log(`✅ Successful transfers: ${successCount}`);
  console.log(`❌ Failed transfers (Insufficient Funds/Locks): ${failCount}`);
  console.log("If your sender account only had enough money for 1 transfer, success should be exactly 1.");
}

async function runIdempotencyTest() {
  console.log("\nStarting Idempotency Test...");
  
  const toAccount = "504ec1a5-de88-41b4-be2b-b6b8b68879c7";
  const fromAccount = "dc8042d6-dd56-48d3-b2f9-5a33e7b21680";
  const amount = 5000; // $5.00
  
  // Generate ONE key and use it for BOTH requests
  const sharedIdempotencyKey = crypto.randomUUID();

  const payload = {
    fromAccount,
    toAccount,
    amount,
    idempotencyKey: sharedIdempotencyKey
  };

  // 1. Send the first request (Should Succeed)
  const firstResponse = await fetch(API_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  console.log(`First request status: ${firstResponse.status} (Expected: 200)`);

  // 2. Send the exact same request again (Should Fail with 409)
  const secondResponse = await fetch(API_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  
  const secondData = await secondResponse.json();
  console.log(`Second request status: ${secondResponse.status} (Expected: 409)`);
  console.log(`Second request error: ${secondData.error}`);
}

// Execute the tests
async function runAll() {
  await runIdempotencyTest();
  await runConcurrencyTest();
}

runAll();

