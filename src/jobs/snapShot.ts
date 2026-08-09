
import {prisma} from "../../lib/prisma"
import { getAccountBalance } from '../../utils/ledgetEngine'; // Adjust path to your function
import { CronJob } from 'cron';




// Run every night at midnight: '0 0 * * *'
const nightlySnapshotJob=new CronJob('0 0 * * *', async () => {
  console.log('📸 Starting nightly balance snapshots...');
  
  const exactMidnight = new Date(); // The exact time we are snapshotting

  try {
    // 1. Get all active accounts (in a real app, you would batch/paginate these)
    const accounts = await prisma.account.findMany({
      select: { id: true }
    });

    for (const account of accounts) {
      // 2. Calculate their balance exactly up to this moment
      // We pass the main prisma client as 'tx' here since we aren't in a transaction
      const currentBalance = await getAccountBalance({
        accountId: account.id,
        asofDate: exactMidnight,
        tx: prisma 
      });

      // 3. Save the snapshot
      await prisma.balanceSnapshot.create({
        data: {
          accountId: account.id,
          balance: currentBalance,
          asofDate: exactMidnight
        }
      });
    }
    
    console.log('✅ Nightly snapshots completed successfully.');

  } catch (error) {
    console.error('❌ Failed to run snapshots:', error);
  }
});

nightlySnapshotJob.start()
