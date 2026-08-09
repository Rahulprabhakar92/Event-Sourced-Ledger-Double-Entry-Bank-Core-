import express from "express"
import { prisma } from "../lib/prisma"
import { error } from "node:console"
import { getAccountBalance } from "../utils/ledgetEngine"
import { data } from "react-router-dom"
import { Prisma } from "../generated/prisma/browser"
import { currency } from "../generated/prisma/browser"
const app=express()
app.use(express.json())


function getExchangeRate(fromCurrency:string ,toCurrency:string){
    if(fromCurrency==="USD" && toCurrency==="EUR") return 0.92;
    if(fromCurrency==="EUR" && toCurrency==="USD") return 1.09;
}

app.post("/api/accounts",async(req,res)=>{
    const {accountNumber,holderName,currency,type}=req.body

    try{
        const account=await prisma.account.create({
        data:{
            accountNumber,holderName,currency,type
        }
    })
    res.json({message:"Account created",accountId:account.id})

    }catch(err){
        res.status(400).json({message:"Bad Request"})
    }
})

app.post("/api/ledger/deposit",async(req,res)=>{
    const {accountId,amount,referenceId}=req.body;

    if(!amount||!accountId){
        return res.status(404).json({error:"Invalid AccounId"})
    }
    const idempotencyKey=referenceId||crypto.randomUUID();
    
    try{
        const result=await prisma.$transaction(async(tx)=>{
            const vault=await tx.account.findUnique({
                where:{accountNumber:"VAULT-001"}
            })
            if(!vault){
                throw new Error("SYSTEM VAULT_NOT_FOUND")
            }

            const transaction=await tx.transaction.create({
                data:{
                    description:`DEPOSIT: +${amount} cents to Account ${accountId}`,
                    referenceId:idempotencyKey
                }
            })

            await tx.ledgerEntry.createMany({
                data:[
                    {
                        transactionId:transaction.id,
                        accountId:vault.id,
                        entryType:"DEBIT",
                        amount:amount
                    },
                    {
                        transactionId:transaction.id,
                        accountId:accountId,
                        entryType:'CREDIT',
                        amount:amount
                    }
                ]
            })

            return transaction
        })
       return res.status(201).json({
        success:true,
        message:"Deposit Successfull",
        transactionId:result.id,
        referenceId:idempotencyKey
       })

    } catch (err: any) {
    // Handle duplicate referenceId (Idempotency conflict)
    if (err.code === "P2002") {
      return res.status(409).json({ 
        error: "DUPLICATE_TRANSACTION: This referenceId has already been processed." 
      });
    }

    console.error("Deposit Error:", err);
    return res.status(500).json({ error: err.message || "Internal Server Error" });
  }
});

app.post("/api/ledger/transfer",async(req,res)=>{
    const{fromAccount,toAccount,amount,idempotencyKey}=req.body;
      try{
         await prisma.$transaction(
            async(tx)=>{

                const sender=await tx.account.findUnique({where:{id:fromAccount}})
                const reciver=await tx.account.findUnique({where:{id:toAccount}})

                if (!sender || !reciver) {
                throw new Error("ACCOUNT_NOT_FOUND");
            }

                const rate=getExchangeRate(sender?.currency,reciver?.currency)



            const isbalanceExsits=await getAccountBalance({accountId:fromAccount,tx})
            if(isbalanceExsits<amount){
                throw new Error("INSUFFICIENT_FUNDS")
            }


            const createdTransactions = await tx.transaction.create({
                data: 
                    {
                    description: `Transferred from ${fromAccount} to ${toAccount} ${amount}`,
                    referenceId: idempotencyKey
                    },
                    
                });
                if(!rate) throw error("rate issue")

                const SenderExchange=Math.floor(rate*amount);

    

                await tx.ledgerEntry.createMany({
                data:[
                    {
                        transactionId:createdTransactions.id,
                        accountId:fromAccount,
                        entryType:"DEBIT",
                        amount:amount,
                        currency:sender.currency as currency,
                        exchangeRate:1.0,
                        baseAmount: amount,


                    },
                    {
                        transactionId:createdTransactions.id,
                        accountId:toAccount,
                        entryType:'CREDIT',
                        amount:SenderExchange,
                        currency:reciver.currency as currency,
                        exchangeRate:rate,
                        baseAmount: amount,

                    }
                ]
            })
                        
            },{
                isolationLevel:Prisma.TransactionIsolationLevel.Serializable

            })
            return res.status(200).json({ message: "Transfer successful" });
        }catch (err:any) {
    if (err.message === "INSUFFICIENT_FUNDS") {
      return res.status(401).json({ message: "Not enough balance" });
    }
    if (err.code === "P2002") {
      return res.status(409).json({ 
        error: "DUPLICATE_TRANSACTION: This referenceId has already been processed." 
      });
    }

    console.error("Transfer Error:", err);
    return res.status(500).json({ error: "Internal Server Error" });
  }
        });

app.get("/api/accounts/:id/balance",async (req,res)=>{
    const {id}=req.params
    const {asof}=req.query 
    const parsedDate=asof? new Date(asof as string) : new Date()

    try{
            await prisma.$transaction(async (tx)=>{
            const balance=await getAccountBalance({accountId:id,tx,asofDate:parsedDate})
            res.json({message:"The Balance",balance})

        })
    }catch (err) {
        console.error("Failed to get balance:", err);
        res.status(500).json({ error: "Internal server error" });
        }

}) 

app.get("/api/accounts/:id/audit",async(req,res)=>{
    const {id}=req.params

    try{
        const auditTrail=await prisma.ledgerEntry.findMany({
            where:{
                accountId:id
            },
            orderBy:{
                timestamp:"asc"
            },
            include:{
                transaction:true
            }
        })

        return res.status(200).send({
            success:true,
            data:auditTrail
        })
    }catch(err){
        return res.status(400).json({success:false})
    }

})

app.listen(3000,()=>{
    console.log("Port 3000")
})