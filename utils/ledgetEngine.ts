import { Prisma } from "../generated/prisma/client"

interface balanceType{
    accountId:string
    asofDate?:Date
    tx:Prisma.TransactionClient
}
export async function getAccountBalance({accountId,asofDate=new Date,tx}:balanceType){

    const snapShot=await tx.balanceSnapshot.findFirst(
        {where:{
            accountId:accountId,
            asofDate:{lte:asofDate}
        },
        orderBy:{
            asofDate:'desc'
        }
        })

        const snapShotbalance=snapShot?.balance??0;
        const lastSnapShotDate=snapShot?.asofDate?? new Date(0)



    const credits=await tx.ledgerEntry.aggregate({
        _sum:{amount:true},
        where:{
            accountId:accountId,
            entryType:'CREDIT',
            timestamp:{gt:lastSnapShotDate,lte:asofDate}
        }
    })
    const debits=await tx.ledgerEntry.aggregate({
        _sum:{amount:true},
        where:{
            accountId:accountId,
            entryType:'DEBIT',
            timestamp:{gt:lastSnapShotDate,lte:asofDate}
        }
    })

    const totalCredits=credits._sum.amount||0;
    const totalDebits=debits._sum.amount||0;

    return snapShotbalance+totalCredits-totalDebits;

}

