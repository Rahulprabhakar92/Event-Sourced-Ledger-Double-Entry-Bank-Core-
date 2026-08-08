import { Prisma } from "../generated/prisma/client"

interface balanceType{
    accountId:string
    asofDate?:Date
    tx:Prisma.TransactionClient
}
export async function getAccountBalance({accountId,asofDate=new Date,tx}:balanceType){
    const credits=await tx.ledgerEntry.aggregate({
        _sum:{amount:true},
        where:{
            accountId:accountId,
            entryType:'CREDIT',
            timestamp:{lte:asofDate}
        }
    })
    const debits=await tx.ledgerEntry.aggregate({
        _sum:{amount:true},
        where:{
            accountId:accountId,
            entryType:'DEBIT',
            timestamp:{lte:asofDate}
        }
    })

    const totalCredits=credits._sum.amount||0;
    const totalDebits=debits._sum.amount||0;

    return totalCredits-totalDebits;

}

